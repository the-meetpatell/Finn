#!/usr/bin/env bash
#
# One-time bootstrap for a Finn GCP environment.
#
# Creates the GCP project, attaches billing, enables minimum APIs, and creates
# the Terraform state bucket. Idempotent — re-runs are safe.
#
# Usage: ./bootstrap.sh <env>
#   env: dev | prod
set -euo pipefail

ENV="${1:?usage: $0 <env>  (dev|prod)}"
REGION="me-central1"
PROJECT_PREFIX="finn-uae-${ENV}"
SUFFIX="$(openssl rand -hex 3)"
PROJECT_ID="${PROJECT_PREFIX}-${SUFFIX}"
STATE_BUCKET="finn-tf-state-${ENV}-${SUFFIX}"

echo "==> Bootstrapping Finn GCP environment: ${ENV}"
echo "==> Project ID: ${PROJECT_ID}"
echo "==> Region:     ${REGION}"
echo "==> State bucket: gs://${STATE_BUCKET}"
echo

# 1. Discover billing account
BILLING_ACCOUNT="$(gcloud beta billing accounts list \
  --filter='open=true' --format='value(name)' --limit=1)"
if [[ -z "${BILLING_ACCOUNT}" ]]; then
  echo "ERROR: no open billing account found." >&2
  exit 1
fi
echo "==> Using billing account: ${BILLING_ACCOUNT}"

# 2. Create project (idempotent — skip if exists)
if ! gcloud projects describe "${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud projects create "${PROJECT_ID}" --name="Finn UAE ${ENV}"
fi

# 3. Link billing
gcloud beta billing projects link "${PROJECT_ID}" --billing-account="${BILLING_ACCOUNT}"

# 4. Enable APIs (only those Terraform needs to bootstrap itself)
gcloud services enable \
  cloudresourcemanager.googleapis.com \
  serviceusage.googleapis.com \
  iam.googleapis.com \
  iamcredentials.googleapis.com \
  storage.googleapis.com \
  --project="${PROJECT_ID}"

# 5. Create state bucket (regional, versioned, soft-delete 30d)
if ! gcloud storage buckets describe "gs://${STATE_BUCKET}" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://${STATE_BUCKET}" \
    --project="${PROJECT_ID}" \
    --location="${REGION}" \
    --default-storage-class=STANDARD \
    --uniform-bucket-level-access \
    --soft-delete-duration=30d
  gcloud storage buckets update "gs://${STATE_BUCKET}" --versioning
fi

# 6. Create bootstrap service account
SA_EMAIL="terraform-bootstrap@${PROJECT_ID}.iam.gserviceaccount.com"
if ! gcloud iam service-accounts describe "${SA_EMAIL}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud iam service-accounts create terraform-bootstrap \
    --project="${PROJECT_ID}" \
    --display-name="Terraform bootstrap (run by humans, not CI)"
fi

# 7. Grant the bootstrap SA project-level roles
for ROLE in \
  roles/owner \
  roles/iam.workloadIdentityPoolAdmin \
  roles/accesscontextmanager.policyAdmin; do
  gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
    --member="serviceAccount:${SA_EMAIL}" \
    --role="${ROLE}" \
    --condition=None >/dev/null
done

# 8. Output values
cat <<EOF

==> Bootstrap complete.

Put these in infra/envs/${ENV}/terraform.tfvars:

  project_id                = "${PROJECT_ID}"
  region                    = "${REGION}"
  billing_account           = "${BILLING_ACCOUNT}"

State bucket (pass to terraform init via -backend-config="bucket=..."):

  ${STATE_BUCKET}

Authenticate as the bootstrap SA before running terraform:

  gcloud auth application-default login \\
    --impersonate-service-account=${SA_EMAIL}

EOF
