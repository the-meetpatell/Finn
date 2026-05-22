# Rung 0 — GCP Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up a live, empty UAE GCP dev environment via Terraform so Plans #2 (identity + WorkOS + AlloyDB), #3 (audit + KMS), and #4 (cfo-orchestrator persistence + end-to-end Cloud Run deploy) can run. Exit state: `terraform apply` succeeds; AlloyDB cluster is reachable from Cloud Run via private IP; WIF lets GitHub Actions deploy without service-account keys; VPC-SC perimeter is enforced.

**Architecture:** One Terraform root in `infra/`. Modules split by concern (`project`, `network`, `alloydb`, `kms`, `secret-manager`, `wif`, `cloud-run-iam`, `vpc-sc`). Single environment composition `infra/envs/dev/` for Rung 0. Region parameterised; ADR-016 resolves to `me-central1` by default (Option A in the ADR — Doha, Qatar). State stored in a GCS bucket bootstrapped via gcloud (out-of-band, since the bucket has to exist before Terraform runs). WIF lets GitHub Actions run `terraform plan` on PRs and `terraform apply` on protected branches without service-account keys.

**Tech Stack:** Terraform 1.10.x, `hashicorp/google` and `hashicorp/google-beta` providers (~> 6.x), gcloud CLI, GitHub Actions, AlloyDB Postgres 16, Cloud KMS, VPC Service Controls.

---

## ⚠️ Cost & risk callout

This plan provisions **paid GCP resources**. Approximate dev-environment monthly cost (UAE region, smallest instance sizes):

| Resource | Monthly cost (est.) |
|---|---|
| AlloyDB Primary (1 instance, `2 vCPU`, no read pool) | ~$280 |
| Cloud NAT + egress | ~$10 |
| Cloud KMS keyring + keys | ~$1 |
| Cloud Storage state bucket | <$1 |
| Cloud Run (idle) | $0 |
| Logging / Monitoring | <$5 |
| **Total** | **~$300/month** |

A budget alert is created in Task 3. **The first `terraform apply` is the cost-commit point.** Owner must review `terraform plan` output before approving.

**Operational risk:**
- AlloyDB clusters cannot be paused — they bill continuously until `terraform destroy`.
- VPC-SC misconfiguration can lock CI out of the project. The plan creates an "ingress" allow rule for the GHA service account before enabling enforcement, and starts the perimeter in dry-run mode.
- State bucket has versioning + 30-day soft-delete enabled to recover from accidental state file corruption.

---

## Prerequisites (verify before starting)

The implementing engineer must confirm:

1. **gcloud CLI installed** — `gcloud --version` shows ≥ 470.0.0.
2. **Terraform installed** — `terraform --version` shows 1.10.x. Use `tfenv` or `mise` if multiple versions needed.
3. **Owner role on a billing account** — `gcloud beta billing accounts list` returns at least one account.
4. **GitHub repo admin** — for the `the-meetpatell/Finn` repo (to add WIF settings).
5. **ADR-016 resolved or default accepted** — default is `me-central1` (Doha) per the ADR Option A.
6. **No existing GCP project with the planned ID** — bootstrap step picks `finn-uae-<env>-<6-char-suffix>`.

---

## File structure (what's created)

```
infra/
├── README.md                              # how to bootstrap + apply
├── .terraform-version                     # 1.10.5
├── .gitignore                             # *.tfstate*, .terraform/, *.tfvars (allowlist .example)
├── bootstrap/
│   └── bootstrap.sh                       # one-time gcloud commands to create the state bucket + bootstrap SA
├── modules/
│   ├── project/main.tf                    # project + APIs + budget
│   ├── network/main.tf                    # VPC + subnets + NAT + PSA + Serverless VPC Connector
│   ├── network/outputs.tf
│   ├── alloydb/main.tf                    # cluster + primary instance + DB + roles
│   ├── alloydb/variables.tf
│   ├── alloydb/outputs.tf
│   ├── kms/main.tf                        # keyring (keys created by Plans #3-#4)
│   ├── kms/outputs.tf
│   ├── secret-manager/main.tf             # SM API enablement + IAM bindings
│   ├── wif/main.tf                        # GitHub Actions identity pool + provider + SAs
│   ├── wif/variables.tf
│   ├── wif/outputs.tf
│   ├── cloud-run-iam/main.tf              # per-service SAs + IAM bindings
│   └── vpc-sc/main.tf                     # AccessContextManager policy + perimeter
└── envs/
    └── dev/
        ├── backend.tf                     # GCS backend
        ├── main.tf                        # composes modules
        ├── variables.tf
        ├── outputs.tf
        ├── terraform.tfvars.example       # template
        └── providers.tf                   # google + google-beta with project + region

.github/workflows/
└── infra-plan.yml                         # PR-time terraform plan via WIF

docs/adrs/
└── ADR-022-rung-0-gcp-foundations.md      # decisions captured during apply
```

---

## Task 0: Resolve ADR-016 region (decision, no code)

**Files:**
- Modify: `docs/adrs/ADR-016-uae-region-pending.md`

- [ ] **Step 1: Confirm the region choice with the founder.**

Default (per ADR Option A): `me-central1` (Doha, Qatar). If a different option is chosen, update the rest of this plan's region references before continuing.

- [ ] **Step 2: Update ADR-016 status from PENDING to ACCEPTED.**

Edit the file: change `| Status | **PENDING founder decision** |` to `| Status | **Accepted** |` and add a "Decision" section at the end:

```markdown
## Decision

**Option A — `me-central1` (Doha, Qatar).** Accepted 2026-MM-DD by [founder name].

Rationale: lowest operational complexity, GCC in-region equivalent acceptable under PDPL Articles 22–25 with explicit consent + cross-border safeguards already in the privacy policy template.
```

- [ ] **Step 3: Commit.**

```bash
git add docs/adrs/ADR-016-uae-region-pending.md
git commit -m "docs(adrs): resolve ADR-016 — UAE region = me-central1 (Doha)"
```

---

## Task 1: Tooling pins + infra/ skeleton

**Files:**
- Create: `infra/.terraform-version`
- Create: `infra/.gitignore`
- Create: `infra/README.md`

- [ ] **Step 1: Create Terraform version pin.**

Create `infra/.terraform-version`:

```
1.10.5
```

- [ ] **Step 2: Create gitignore.**

Create `infra/.gitignore`:

```gitignore
*.tfstate
*.tfstate.*
*.tfstate.backup
crash.log
crash.*.log

.terraform/
.terraform.lock.hcl.bak

*.tfplan
*.tfplan.binary

terraform.tfvars
*.auto.tfvars
!terraform.tfvars.example
!*.auto.tfvars.example
```

- [ ] **Step 3: Create `infra/README.md`.**

```markdown
# Finn — Infrastructure

Terraform-managed UAE GCP environment for Phase 1 (read-only AI CFO).

**Region:** `me-central1` (Doha, Qatar) — see [ADR-016](../docs/adrs/ADR-016-uae-region-pending.md).
**Environments:** `dev` only at Rung 0. `prod` is added at Rung 1 cut-over.
**State backend:** GCS bucket `gs://finn-tf-state-<env>-<suffix>` in the same project, with versioning + 30-day soft-delete.

## First-time bootstrap

The state bucket has to exist before Terraform runs (chicken-and-egg). Bootstrap it via gcloud:

\`\`\`bash
./bootstrap/bootstrap.sh dev
\`\`\`

The script creates the project, enables minimum APIs, creates the state bucket, and prints the values to put in `envs/dev/terraform.tfvars`.

## Apply changes

\`\`\`bash
cd envs/dev
cp terraform.tfvars.example terraform.tfvars
# edit terraform.tfvars with values from bootstrap output
terraform init -backend-config="bucket=<STATE_BUCKET>"
terraform plan -out=plan.tfplan
# review plan
terraform apply plan.tfplan
\`\`\`

## CI behavior

- PRs touching `infra/**` trigger `.github/workflows/infra-plan.yml` which runs `terraform plan` via WIF and posts the result as a PR comment.
- Apply is run **manually from a maintainer's machine** until Rung 1 (deferred to a future plan that hardens CI applies).
```

- [ ] **Step 4: Commit.**

```bash
git add infra/.terraform-version infra/.gitignore infra/README.md
git commit -m "chore(infra): pin Terraform 1.10.5 and add infra/ skeleton"
```

---

## Task 2: Bootstrap script (state bucket + bootstrap SA via gcloud)

**Files:**
- Create: `infra/bootstrap/bootstrap.sh`

This script is run **once per environment** and creates the GCP project, enables baseline APIs, and creates the Terraform state bucket. Terraform takes over after this.

- [ ] **Step 1: Write bootstrap script.**

Create `infra/bootstrap/bootstrap.sh`:

```bash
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

  project_id          = "${PROJECT_ID}"
  region              = "${REGION}"
  state_bucket        = "${STATE_BUCKET}"
  billing_account     = "${BILLING_ACCOUNT}"
  bootstrap_sa_email  = "${SA_EMAIL}"

Authenticate as the bootstrap SA before running terraform:

  gcloud auth application-default login \\
    --impersonate-service-account=${SA_EMAIL}

EOF
```

- [ ] **Step 2: Make the script executable.**

```bash
chmod +x infra/bootstrap/bootstrap.sh
```

- [ ] **Step 3: Verify syntax (do NOT run yet).**

```bash
bash -n infra/bootstrap/bootstrap.sh
echo "exit: $?"
```

Expected: `exit: 0`.

- [ ] **Step 4: Commit.**

```bash
git add infra/bootstrap/bootstrap.sh
git commit -m "feat(infra): add bootstrap.sh — creates project, billing link, state bucket"
```

---

## Task 3: Project module

**Files:**
- Create: `infra/modules/project/main.tf`

- [ ] **Step 1: Write project module.**

Create `infra/modules/project/main.tf`:

```hcl
# Enables the APIs needed by Phase 1 services.
# The project itself is created by bootstrap.sh and passed in via var.project_id.

variable "project_id" {
  type        = string
  description = "GCP project ID (created by bootstrap.sh)."
}

variable "billing_account" {
  type        = string
  description = "Billing account ID, e.g. 0123AB-456789-CDEF01."
}

variable "budget_amount_usd" {
  type        = number
  default     = 500
  description = "Monthly budget alert threshold in USD."
}

variable "budget_notification_email" {
  type        = string
  description = "Email to receive budget alerts."
}

locals {
  apis = [
    "alloydb.googleapis.com",
    "run.googleapis.com",
    "compute.googleapis.com",
    "vpcaccess.googleapis.com",
    "servicenetworking.googleapis.com",
    "cloudkms.googleapis.com",
    "secretmanager.googleapis.com",
    "cloudtasks.googleapis.com",
    "cloudscheduler.googleapis.com",
    "accesscontextmanager.googleapis.com",
    "artifactregistry.googleapis.com",
    "logging.googleapis.com",
    "monitoring.googleapis.com",
    "cloudtrace.googleapis.com",
    "billingbudgets.googleapis.com",
    "sts.googleapis.com",
  ]
}

resource "google_project_service" "apis" {
  for_each                   = toset(local.apis)
  project                    = var.project_id
  service                    = each.key
  disable_dependent_services = false
  disable_on_destroy         = false
}

data "google_billing_account" "this" {
  billing_account = var.billing_account
}

resource "google_monitoring_notification_channel" "email" {
  project      = var.project_id
  display_name = "Budget alerts — ${var.budget_notification_email}"
  type         = "email"
  labels = {
    email_address = var.budget_notification_email
  }

  depends_on = [google_project_service.apis]
}

resource "google_billing_budget" "monthly" {
  billing_account = data.google_billing_account.this.id
  display_name    = "finn-${var.project_id}-monthly"

  budget_filter {
    projects = ["projects/${var.project_id}"]
  }

  amount {
    specified_amount {
      currency_code = "USD"
      units         = var.budget_amount_usd
    }
  }

  threshold_rules { threshold_percent = 0.5 }
  threshold_rules { threshold_percent = 0.9 }
  threshold_rules { threshold_percent = 1.0 }

  all_updates_rule {
    monitoring_notification_channels = [google_monitoring_notification_channel.email.id]
    disable_default_iam_recipients   = false
  }
}

output "enabled_apis" {
  value = [for s in google_project_service.apis : s.service]
}
```

- [ ] **Step 2: Validate the module standalone.**

```bash
cd infra/modules/project
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 3: Commit.**

```bash
git add infra/modules/project/main.tf
git commit -m "feat(infra): add project module — APIs + budget alert"
```

---

## Task 4: Network module

**Files:**
- Create: `infra/modules/network/main.tf`
- Create: `infra/modules/network/outputs.tf`

- [ ] **Step 1: Write network module.**

Create `infra/modules/network/main.tf`:

```hcl
variable "project_id" { type = string }
variable "region" { type = string }
variable "vpc_name" {
  type    = string
  default = "finn-vpc"
}
variable "subnet_cidr" {
  type    = string
  default = "10.10.0.0/20"
}
variable "psa_cidr" {
  type        = string
  default     = "10.20.0.0/16"
  description = "Private Service Access range for AlloyDB."
}
variable "connector_cidr" {
  type        = string
  default     = "10.30.0.0/28"
  description = "Serverless VPC Access connector range (/28 minimum)."
}

resource "google_compute_network" "vpc" {
  project                 = var.project_id
  name                    = var.vpc_name
  auto_create_subnetworks = false
  routing_mode            = "REGIONAL"
}

resource "google_compute_subnetwork" "primary" {
  project                  = var.project_id
  name                     = "${var.vpc_name}-primary"
  network                  = google_compute_network.vpc.id
  region                   = var.region
  ip_cidr_range            = var.subnet_cidr
  private_ip_google_access = true

  log_config {
    aggregation_interval = "INTERVAL_5_SEC"
    flow_sampling        = 0.5
    metadata             = "INCLUDE_ALL_METADATA"
  }
}

resource "google_compute_global_address" "psa" {
  project       = var.project_id
  name          = "${var.vpc_name}-psa"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = google_compute_network.vpc.id
  address       = split("/", var.psa_cidr)[0]
}

resource "google_service_networking_connection" "psa" {
  network                 = google_compute_network.vpc.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.psa.name]
}

resource "google_compute_router" "router" {
  project = var.project_id
  name    = "${var.vpc_name}-router"
  region  = var.region
  network = google_compute_network.vpc.id
}

resource "google_compute_router_nat" "nat" {
  project                            = var.project_id
  name                               = "${var.vpc_name}-nat"
  router                             = google_compute_router.router.name
  region                             = var.region
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"

  log_config {
    enable = true
    filter = "ERRORS_ONLY"
  }
}

resource "google_vpc_access_connector" "connector" {
  project        = var.project_id
  name           = "finn-cr-connector"
  region         = var.region
  network        = google_compute_network.vpc.name
  ip_cidr_range  = var.connector_cidr
  min_throughput = 200
  max_throughput = 300
}
```

Create `infra/modules/network/outputs.tf`:

```hcl
output "vpc_id" { value = google_compute_network.vpc.id }
output "vpc_self_link" { value = google_compute_network.vpc.self_link }
output "subnet_self_link" { value = google_compute_subnetwork.primary.self_link }
output "psa_connection" { value = google_service_networking_connection.psa.network }
output "connector_id" { value = google_vpc_access_connector.connector.id }
output "connector_name" { value = google_vpc_access_connector.connector.name }
```

- [ ] **Step 2: Validate.**

```bash
cd infra/modules/network
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 3: Commit.**

```bash
git add infra/modules/network/
git commit -m "feat(infra): add network module — VPC, subnet, NAT, PSA, VPC connector"
```

---

## Task 5: AlloyDB module

**Files:**
- Create: `infra/modules/alloydb/variables.tf`
- Create: `infra/modules/alloydb/main.tf`
- Create: `infra/modules/alloydb/outputs.tf`

- [ ] **Step 1: Variables.**

Create `infra/modules/alloydb/variables.tf`:

```hcl
variable "project_id" { type = string }
variable "region" { type = string }
variable "vpc_self_link" { type = string }
variable "cluster_name" {
  type    = string
  default = "finn-cluster"
}
variable "app_user" {
  type    = string
  default = "app"
}
variable "app_user_password_secret_id" {
  type        = string
  description = "Secret Manager secret ID holding the app user's password."
}
variable "instance_cpu_count" {
  type    = number
  default = 2
}
```

- [ ] **Step 2: Main.**

Create `infra/modules/alloydb/main.tf`:

```hcl
# AlloyDB Primary cluster with private IP only (no public IP).
# RLS is enabled per-table by the application migrations (Plans #2, #3).

resource "google_alloydb_cluster" "primary" {
  project    = var.project_id
  location   = var.region
  cluster_id = var.cluster_name
  network_config {
    network = var.vpc_self_link
  }
  database_version = "POSTGRES_16"

  initial_user {
    user     = "postgres"
    password = data.google_secret_manager_secret_version.postgres_password.secret_data
  }

  deletion_policy = "DEFAULT"
}

resource "google_alloydb_instance" "primary" {
  cluster       = google_alloydb_cluster.primary.name
  instance_id   = "${var.cluster_name}-primary"
  instance_type = "PRIMARY"

  machine_config {
    cpu_count = var.instance_cpu_count
  }

  database_flags = {
    "alloydb.iam_authentication" = "on"
    "log_min_duration_statement" = "500"
  }
}

data "google_secret_manager_secret_version" "postgres_password" {
  project = var.project_id
  secret  = "alloydb-postgres-password"
}

data "google_secret_manager_secret_version" "app_password" {
  project = var.project_id
  secret  = var.app_user_password_secret_id
}

resource "google_alloydb_user" "app" {
  cluster        = google_alloydb_cluster.primary.name
  user_id        = var.app_user
  user_type      = "ALLOYDB_BUILT_IN"
  password       = data.google_secret_manager_secret_version.app_password.secret_data
  database_roles = ["alloydbsuperuser"] # downgraded by Plan #2 migration to least-privilege NOBYPASSRLS role

  depends_on = [google_alloydb_instance.primary]
}
```

- [ ] **Step 3: Outputs.**

Create `infra/modules/alloydb/outputs.tf`:

```hcl
output "cluster_id" { value = google_alloydb_cluster.primary.cluster_id }
output "cluster_name" { value = google_alloydb_cluster.primary.name }
output "instance_id" { value = google_alloydb_instance.primary.instance_id }
output "instance_uri" { value = google_alloydb_instance.primary.uri }
output "ip_address" { value = google_alloydb_instance.primary.ip_address }
```

- [ ] **Step 4: Validate.**

```bash
cd infra/modules/alloydb
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 5: Commit.**

```bash
git add infra/modules/alloydb/
git commit -m "feat(infra): add alloydb module — Postgres 16 primary cluster + app user"
```

---

## Task 6: KMS module

**Files:**
- Create: `infra/modules/kms/main.tf`
- Create: `infra/modules/kms/outputs.tf`

- [ ] **Step 1: Write KMS module.**

Create `infra/modules/kms/main.tf`:

```hcl
# Keyring + the keys needed at Rung 0.
# Per-tenant CMEK keys are created by Plan #2 (when tenant onboarding lands).
# Audit-signing key is created by Plan #3 (when audit moves off the dev placeholder).

variable "project_id" { type = string }
variable "region" { type = string }
variable "keyring_name" {
  type    = string
  default = "finn-keyring"
}

resource "google_kms_key_ring" "main" {
  project  = var.project_id
  name     = var.keyring_name
  location = var.region
}

resource "google_kms_crypto_key" "state_bucket" {
  name            = "tf-state"
  key_ring        = google_kms_key_ring.main.id
  rotation_period = "7776000s" # 90 days
  purpose         = "ENCRYPT_DECRYPT"

  version_template {
    algorithm        = "GOOGLE_SYMMETRIC_ENCRYPTION"
    protection_level = "SOFTWARE"
  }

  lifecycle {
    prevent_destroy = true
  }
}
```

Create `infra/modules/kms/outputs.tf`:

```hcl
output "keyring_id" { value = google_kms_key_ring.main.id }
output "keyring_name" { value = google_kms_key_ring.main.name }
output "state_bucket_key_id" { value = google_kms_crypto_key.state_bucket.id }
```

- [ ] **Step 2: Validate.**

```bash
cd infra/modules/kms
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 3: Commit.**

```bash
git add infra/modules/kms/
git commit -m "feat(infra): add kms module — keyring + state-bucket key"
```

---

## Task 7: Secret Manager module

**Files:**
- Create: `infra/modules/secret-manager/main.tf`

- [ ] **Step 1: Write Secret Manager module.**

Create `infra/modules/secret-manager/main.tf`:

```hcl
# Creates the minimum set of secret containers Rung 0 needs.
# Secret VALUES are added manually via gcloud after the empty containers exist.
#
# Adding a value:
#   echo -n 'real-password' | gcloud secrets versions add NAME --data-file=- --project=PROJECT

variable "project_id" { type = string }
variable "region" { type = string }

locals {
  rung_0_secrets = [
    "alloydb-postgres-password",
    "alloydb-app-password",
  ]
}

resource "google_secret_manager_secret" "rung_0" {
  for_each  = toset(local.rung_0_secrets)
  project   = var.project_id
  secret_id = each.key

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }
}

output "secret_ids" {
  value = [for s in google_secret_manager_secret.rung_0 : s.secret_id]
}
```

- [ ] **Step 2: Validate.**

```bash
cd infra/modules/secret-manager
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 3: Commit.**

```bash
git add infra/modules/secret-manager/
git commit -m "feat(infra): add secret-manager module — Rung 0 secret containers"
```

---

## Task 8: WIF module

**Files:**
- Create: `infra/modules/wif/variables.tf`
- Create: `infra/modules/wif/main.tf`
- Create: `infra/modules/wif/outputs.tf`

- [ ] **Step 1: Variables.**

Create `infra/modules/wif/variables.tf`:

```hcl
variable "project_id" { type = string }
variable "github_owner" {
  type    = string
  default = "the-meetpatell"
}
variable "github_repo" {
  type    = string
  default = "Finn"
}
variable "github_main_ref" {
  type    = string
  default = "refs/heads/main"
}
```

- [ ] **Step 2: Main.**

Create `infra/modules/wif/main.tf`:

```hcl
# Workload Identity Federation lets GitHub Actions impersonate a GCP SA using
# the GitHub-issued OIDC token. No long-lived JSON keys are ever issued.

resource "google_iam_workload_identity_pool" "gha" {
  project                   = var.project_id
  workload_identity_pool_id = "github-actions"
  display_name              = "GitHub Actions"
  description               = "OIDC pool for GHA in ${var.github_owner}/${var.github_repo}"
}

resource "google_iam_workload_identity_pool_provider" "github" {
  project                            = var.project_id
  workload_identity_pool_id          = google_iam_workload_identity_pool.gha.workload_identity_pool_id
  workload_identity_pool_provider_id = "github"
  display_name                       = "GitHub OIDC"
  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.actor"      = "assertion.actor"
    "attribute.repository" = "assertion.repository"
    "attribute.ref"        = "assertion.ref"
  }
  attribute_condition = "assertion.repository == '${var.github_owner}/${var.github_repo}'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account" "gha_plan" {
  project      = var.project_id
  account_id   = "gha-infra-plan"
  display_name = "GHA — infra plan (read-only)"
}

resource "google_service_account" "gha_apply" {
  project      = var.project_id
  account_id   = "gha-infra-apply"
  display_name = "GHA — infra apply (main branch only)"
}

resource "google_service_account_iam_member" "gha_plan_wif" {
  service_account_id = google_service_account.gha_plan.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.gha.name}/attribute.repository/${var.github_owner}/${var.github_repo}"
}

resource "google_service_account_iam_member" "gha_apply_wif" {
  service_account_id = google_service_account.gha_apply.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.gha.name}/attribute.ref/${var.github_main_ref}"
}

resource "google_project_iam_member" "gha_plan_viewer" {
  project = var.project_id
  role    = "roles/viewer"
  member  = "serviceAccount:${google_service_account.gha_plan.email}"
}

resource "google_project_iam_member" "gha_apply_editor" {
  project = var.project_id
  role    = "roles/editor"
  member  = "serviceAccount:${google_service_account.gha_apply.email}"
}

resource "google_project_iam_member" "gha_apply_iam_admin" {
  project = var.project_id
  role    = "roles/iam.securityAdmin"
  member  = "serviceAccount:${google_service_account.gha_apply.email}"
}
```

- [ ] **Step 3: Outputs.**

Create `infra/modules/wif/outputs.tf`:

```hcl
output "pool_name" { value = google_iam_workload_identity_pool.gha.name }
output "provider_name" { value = google_iam_workload_identity_pool_provider.github.name }
output "plan_sa_email" { value = google_service_account.gha_plan.email }
output "apply_sa_email" { value = google_service_account.gha_apply.email }
```

- [ ] **Step 4: Validate.**

```bash
cd infra/modules/wif
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 5: Commit.**

```bash
git add infra/modules/wif/
git commit -m "feat(infra): add wif module — GHA OIDC pool + plan/apply service accounts"
```

---

## Task 9: Cloud Run IAM scaffolding module

**Files:**
- Create: `infra/modules/cloud-run-iam/main.tf`

- [ ] **Step 1: Write module.**

Create `infra/modules/cloud-run-iam/main.tf`:

```hcl
# Pre-creates per-service runtime identities so Plans #2-#4 can deploy Cloud
# Run services without further IAM work.

variable "project_id" { type = string }

locals {
  phase_1_services = [
    "identity",
    "audit",
    "cfo-orchestrator",
    "web",
  ]
}

resource "google_service_account" "runtime" {
  for_each     = toset(local.phase_1_services)
  project      = var.project_id
  account_id   = "sa-${each.key}"
  display_name = "Cloud Run runtime — ${each.key}"
}

resource "google_project_iam_member" "runtime_alloydb_client" {
  for_each = google_service_account.runtime
  project  = var.project_id
  role     = "roles/alloydb.client"
  member   = "serviceAccount:${each.value.email}"
}

resource "google_project_iam_member" "runtime_secret_accessor" {
  for_each = google_service_account.runtime
  project  = var.project_id
  role     = "roles/secretmanager.secretAccessor"
  member   = "serviceAccount:${each.value.email}"
}

resource "google_project_iam_member" "runtime_log_writer" {
  for_each = google_service_account.runtime
  project  = var.project_id
  role     = "roles/logging.logWriter"
  member   = "serviceAccount:${each.value.email}"
}

resource "google_project_iam_member" "runtime_trace_agent" {
  for_each = google_service_account.runtime
  project  = var.project_id
  role     = "roles/cloudtrace.agent"
  member   = "serviceAccount:${each.value.email}"
}

output "runtime_service_accounts" {
  value = { for k, sa in google_service_account.runtime : k => sa.email }
}
```

- [ ] **Step 2: Validate.**

```bash
cd infra/modules/cloud-run-iam
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 3: Commit.**

```bash
git add infra/modules/cloud-run-iam/
git commit -m "feat(infra): add cloud-run-iam module — per-service runtime SAs"
```

---

## Task 10: VPC-SC perimeter module

**Files:**
- Create: `infra/modules/vpc-sc/main.tf`

- [ ] **Step 1: Write VPC-SC module.**

Create `infra/modules/vpc-sc/main.tf`:

```hcl
# Single UAE VPC Service Controls perimeter wrapping the project.
# Starts in dry-run mode; flip to enforced after 24h of observation logs.

variable "project_id" { type = string }
variable "project_number" {
  type        = string
  description = "Numeric project number (different from project_id)."
}
variable "billing_account" { type = string }
variable "apply_sa_email" {
  type        = string
  description = "GHA apply SA, allowed to ingress the perimeter."
}
variable "dry_run" {
  type    = bool
  default = true
}

resource "google_access_context_manager_access_policy" "main" {
  parent = "billingAccounts/${var.billing_account}"
  title  = "finn-org-policy"
}

resource "google_access_context_manager_service_perimeter" "uae" {
  parent = "accessPolicies/${google_access_context_manager_access_policy.main.name}"
  name   = "accessPolicies/${google_access_context_manager_access_policy.main.name}/servicePerimeters/finn_uae"
  title  = "Finn UAE perimeter"

  status {
    resources = ["projects/${var.project_number}"]
    restricted_services = [
      "alloydb.googleapis.com",
      "storage.googleapis.com",
      "secretmanager.googleapis.com",
      "cloudkms.googleapis.com",
      "logging.googleapis.com",
    ]

    egress_policies {
      egress_from {
        identity_type = "ANY_IDENTITY"
      }
      egress_to {
        operations {
          service_name = "*"
        }
        external_resources = ["https://api.anthropic.com/*"]
      }
    }

    ingress_policies {
      ingress_from {
        identities = ["serviceAccount:${var.apply_sa_email}"]
        sources {
          access_level = "*"
        }
      }
      ingress_to {
        operations {
          service_name = "*"
        }
        resources = ["projects/${var.project_number}"]
      }
    }
  }

  use_explicit_dry_run_spec = var.dry_run
  spec {
    resources = ["projects/${var.project_number}"]
    restricted_services = [
      "alloydb.googleapis.com",
      "storage.googleapis.com",
      "secretmanager.googleapis.com",
      "cloudkms.googleapis.com",
      "logging.googleapis.com",
    ]
  }
}

output "access_policy_id" { value = google_access_context_manager_access_policy.main.name }
output "perimeter_name" { value = google_access_context_manager_service_perimeter.uae.name }
```

- [ ] **Step 2: Validate.**

```bash
cd infra/modules/vpc-sc
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 3: Commit.**

```bash
git add infra/modules/vpc-sc/
git commit -m "feat(infra): add vpc-sc module — UAE perimeter (dry-run by default)"
```

---

## Task 11: envs/dev/ composition

**Files:**
- Create: `infra/envs/dev/backend.tf`
- Create: `infra/envs/dev/providers.tf`
- Create: `infra/envs/dev/variables.tf`
- Create: `infra/envs/dev/main.tf`
- Create: `infra/envs/dev/outputs.tf`
- Create: `infra/envs/dev/terraform.tfvars.example`

- [ ] **Step 1: Backend.**

Create `infra/envs/dev/backend.tf`:

```hcl
terraform {
  required_version = "~> 1.10.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.10"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 6.10"
    }
  }
  backend "gcs" {
    # bucket is set via -backend-config="bucket=..." on `terraform init`
    prefix = "envs/dev"
  }
}
```

- [ ] **Step 2: Providers.**

Create `infra/envs/dev/providers.tf`:

```hcl
provider "google" {
  project = var.project_id
  region  = var.region
}

provider "google-beta" {
  project = var.project_id
  region  = var.region
}
```

- [ ] **Step 3: Variables.**

Create `infra/envs/dev/variables.tf`:

```hcl
variable "project_id" { type = string }
variable "project_number" { type = string }
variable "region" {
  type    = string
  default = "me-central1"
}
variable "billing_account" { type = string }
variable "budget_notification_email" { type = string }
```

(The `bootstrap_sa_email` from bootstrap.sh output is *not* a Terraform variable — it's used only by the operator when running `gcloud auth application-default login --impersonate-service-account=...`. It does not appear in tfvars.)

- [ ] **Step 4: tfvars template.**

Create `infra/envs/dev/terraform.tfvars.example`:

```hcl
# Copy to terraform.tfvars and fill in.
project_id                = "finn-uae-dev-XXXXXX"
project_number            = "123456789012"
region                    = "me-central1"
billing_account           = "0123AB-456789-CDEF01"
budget_notification_email = "owner@finanshels.com"
```

- [ ] **Step 5: Main composition.**

Create `infra/envs/dev/main.tf`:

```hcl
module "project" {
  source                    = "../../modules/project"
  project_id                = var.project_id
  billing_account           = var.billing_account
  budget_notification_email = var.budget_notification_email
}

module "network" {
  source     = "../../modules/network"
  project_id = var.project_id
  region     = var.region

  depends_on = [module.project]
}

module "kms" {
  source     = "../../modules/kms"
  project_id = var.project_id
  region     = var.region

  depends_on = [module.project]
}

module "secret_manager" {
  source     = "../../modules/secret-manager"
  project_id = var.project_id
  region     = var.region

  depends_on = [module.project]
}

module "alloydb" {
  source                      = "../../modules/alloydb"
  project_id                  = var.project_id
  region                      = var.region
  vpc_self_link               = module.network.vpc_self_link
  app_user_password_secret_id = "alloydb-app-password"

  depends_on = [
    module.network,
    module.secret_manager,
  ]
}

module "wif" {
  source     = "../../modules/wif"
  project_id = var.project_id

  depends_on = [module.project]
}

module "cloud_run_iam" {
  source     = "../../modules/cloud-run-iam"
  project_id = var.project_id

  depends_on = [module.project]
}

module "vpc_sc" {
  source          = "../../modules/vpc-sc"
  project_id      = var.project_id
  project_number  = var.project_number
  billing_account = var.billing_account
  apply_sa_email  = module.wif.apply_sa_email
  dry_run         = true

  depends_on = [module.wif]
}
```

- [ ] **Step 6: Outputs.**

Create `infra/envs/dev/outputs.tf`:

```hcl
output "alloydb_instance_uri" { value = module.alloydb.instance_uri }
output "alloydb_ip" { value = module.alloydb.ip_address }
output "vpc_connector_name" { value = module.network.connector_name }
output "runtime_service_accounts" { value = module.cloud_run_iam.runtime_service_accounts }
output "gha_plan_sa_email" { value = module.wif.plan_sa_email }
output "gha_apply_sa_email" { value = module.wif.apply_sa_email }
output "wif_pool_name" { value = module.wif.pool_name }
output "wif_provider_name" { value = module.wif.provider_name }
output "kms_keyring_id" { value = module.kms.keyring_id }
```

- [ ] **Step 7: Validate the composition.**

```bash
cd infra/envs/dev
terraform init -backend=false
terraform validate
```

Expected: `Success! The configuration is valid.`

- [ ] **Step 8: Commit.**

```bash
git add infra/envs/dev/
git commit -m "feat(infra): compose dev environment — project, network, alloydb, kms, sm, wif, cr-iam, vpc-sc"
```

---

## Task 12: GitHub Actions infra-plan workflow

**Files:**
- Create: `.github/workflows/infra-plan.yml`
- Modify: `infra/README.md`

- [ ] **Step 1: Write workflow.**

Create `.github/workflows/infra-plan.yml`:

```yaml
name: infra-plan

on:
  pull_request:
    paths:
      - 'infra/**'
      - '.github/workflows/infra-plan.yml'

permissions:
  contents: read
  id-token: write
  pull-requests: write

concurrency:
  group: infra-plan-${{ github.ref }}
  cancel-in-progress: true

jobs:
  plan:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v4

      - name: Read .terraform-version
        id: tfver
        run: echo "version=$(cat infra/.terraform-version)" >> "$GITHUB_OUTPUT"

      - uses: hashicorp/setup-terraform@v3
        with:
          terraform_version: ${{ steps.tfver.outputs.version }}

      - id: auth
        uses: google-github-actions/auth@v2
        with:
          workload_identity_provider: ${{ vars.GCP_WIF_PROVIDER }}
          service_account: ${{ vars.GCP_PLAN_SA_EMAIL }}

      - name: terraform init
        working-directory: infra/envs/dev
        run: |
          terraform init \
            -backend-config="bucket=${{ vars.GCP_STATE_BUCKET }}" \
            -input=false

      - name: terraform validate
        working-directory: infra/envs/dev
        run: terraform validate

      - name: terraform plan
        working-directory: infra/envs/dev
        env:
          TF_VAR_project_id: ${{ vars.GCP_PROJECT_ID }}
          TF_VAR_project_number: ${{ vars.GCP_PROJECT_NUMBER }}
          TF_VAR_region: me-central1
          TF_VAR_billing_account: ${{ secrets.GCP_BILLING_ACCOUNT }}
          TF_VAR_budget_notification_email: ${{ vars.BUDGET_NOTIFICATION_EMAIL }}
          TF_VAR_bootstrap_sa_email: ${{ vars.GCP_BOOTSTRAP_SA_EMAIL }}
        run: |
          terraform plan -no-color -input=false -out=plan.tfplan 2>&1 | tee plan.txt

      - name: comment on PR
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const plan = fs.readFileSync('infra/envs/dev/plan.txt', 'utf8').slice(0, 60000);
            await github.rest.issues.createComment({
              owner: context.repo.owner,
              repo: context.repo.repo,
              issue_number: context.issue.number,
              body: '### terraform plan (envs/dev)\n\n```\n' + plan + '\n```'
            });
```

- [ ] **Step 2: Append GitHub repo settings section to `infra/README.md`.**

Append to the existing `infra/README.md`:

```markdown
## GitHub repo settings required

After the first `terraform apply`, set these in the repo's Settings → Secrets & variables → Actions:

**Variables (non-sensitive):**
- `GCP_PROJECT_ID` — from terraform output
- `GCP_PROJECT_NUMBER` — from terraform output
- `GCP_WIF_PROVIDER` — full resource name from terraform output `wif_provider_name`
- `GCP_PLAN_SA_EMAIL` — terraform output `gha_plan_sa_email`
- `GCP_STATE_BUCKET` — name of the GCS state bucket
- `GCP_BOOTSTRAP_SA_EMAIL` — from bootstrap.sh output
- `BUDGET_NOTIFICATION_EMAIL` — owner email

**Secrets (sensitive):**
- `GCP_BILLING_ACCOUNT` — billing account ID
```

- [ ] **Step 3: Commit.**

```bash
git add .github/workflows/infra-plan.yml infra/README.md
git commit -m "feat(ci): add infra-plan workflow — PR-time terraform plan via WIF"
```

---

## Task 13: First apply + smoke test

**Files:** none (operational only)

This is the cost-commit point. Review every output before approving.

- [ ] **Step 1: Run bootstrap.sh.**

```bash
cd infra
./bootstrap/bootstrap.sh dev
```

Expected output ends with a `==> Bootstrap complete.` block containing values for `terraform.tfvars`.

- [ ] **Step 2: Authenticate as the bootstrap SA.**

```bash
gcloud auth application-default login \
  --impersonate-service-account=terraform-bootstrap@<PROJECT_ID>.iam.gserviceaccount.com
```

- [ ] **Step 3: Populate tfvars.**

```bash
cd infra/envs/dev
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with values from bootstrap output. Get project_number with:
#   gcloud projects describe <PROJECT_ID> --format='value(projectNumber)'
```

- [ ] **Step 4: Apply secret containers first, then set password values.**

The `alloydb` module reads passwords from Secret Manager. The `secret_manager` module creates the empty containers but not values. Apply in two stages.

```bash
cd infra/envs/dev
terraform init -backend-config="bucket=<STATE_BUCKET>"
terraform apply -target=module.secret_manager
```

Then put values into the secrets:

```bash
openssl rand -base64 32 | gcloud secrets versions add alloydb-postgres-password --data-file=- --project=<PROJECT_ID>
openssl rand -base64 32 | gcloud secrets versions add alloydb-app-password --data-file=- --project=<PROJECT_ID>
```

- [ ] **Step 5: Run terraform plan.**

```bash
terraform plan -out=plan.tfplan
```

Expected: a multi-page plan showing creation of the project APIs, VPC, AlloyDB cluster + instance, KMS keyring, WIF pool, etc. **Review every resource. Reject if anything outside `me-central1` appears.**

- [ ] **Step 6: Apply (cost commit).**

```bash
terraform apply plan.tfplan
```

This takes ~15-25 minutes (AlloyDB cluster creation is the long pole).

- [ ] **Step 7: Smoke-test created resources.**

Run each command; each must succeed.

```bash
PROJECT_ID="<your project id>"

# Project + APIs
gcloud projects describe "$PROJECT_ID" --format='value(lifecycleState)' | grep -q ACTIVE

# AlloyDB cluster live + reachable
gcloud alloydb clusters list --project="$PROJECT_ID" --region=me-central1 --format='value(state)' | grep -q READY
gcloud alloydb instances list --cluster=finn-cluster --project="$PROJECT_ID" --region=me-central1 --format='value(state)' | grep -q READY

# KMS keyring
gcloud kms keyrings list --project="$PROJECT_ID" --location=me-central1 --format='value(name)' | grep -q finn-keyring

# WIF pool
gcloud iam workload-identity-pools list --project="$PROJECT_ID" --location=global --format='value(name)' | grep -q github-actions

# Runtime service accounts
gcloud iam service-accounts list --project="$PROJECT_ID" --format='value(email)' | grep -q sa-identity
gcloud iam service-accounts list --project="$PROJECT_ID" --format='value(email)' | grep -q sa-audit
gcloud iam service-accounts list --project="$PROJECT_ID" --format='value(email)' | grep -q sa-cfo-orchestrator
gcloud iam service-accounts list --project="$PROJECT_ID" --format='value(email)' | grep -q sa-web
```

If any smoke test fails, do NOT proceed to Plans #2-#4. Fix the failure first.

- [ ] **Step 8: Save outputs for downstream plans.**

```bash
cd infra/envs/dev
terraform output > /tmp/rung-0-terraform-outputs.txt
```

Hold this file locally; Plans #2-#4 will reference values from it. **Do NOT commit it** — it can contain sensitive identifiers.

---

## Task 14: ADR-022 — Rung 0 GCP foundations decisions

**Files:**
- Create: `docs/adrs/ADR-022-rung-0-gcp-foundations.md`

- [ ] **Step 1: Write the ADR.**

Create `docs/adrs/ADR-022-rung-0-gcp-foundations.md`:

```markdown
# ADR-022 — Rung 0 GCP Foundations

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-MM-DD (fill in apply date) |
| Author | Lead Engineer |
| Depends on | ADR-007 (GCP cloud), ADR-016 (UAE region = me-central1) |
| Implements | `docs/superpowers/plans/2026-05-22-rung-0-gcp-foundations.md` |

## Context

Rung 0 needed a live UAE GCP environment for Plans #2 (identity + WorkOS + AlloyDB), #3 (audit + KMS), and #4 (cfo-orchestrator deploy). Plan #1 (this work) provisions that environment via Terraform.

## Decisions

| Concern | Decision | Rationale |
|---|---|---|
| Region | `me-central1` (Doha, Qatar) | ADR-016 Option A. |
| Single environment for Rung 0 | `dev` only; `prod` env file is **not** created until Rung 1 cut-over | Avoid paying for two AlloyDB clusters before there's a paying customer. |
| AlloyDB sizing | 1 primary instance, 2 vCPUs, no read pool, no HA replica | Smallest viable for `pgvector` + RLS testing; ~$280/month. |
| State backend | GCS in same project, versioned + 30-day soft-delete | Single-region simplicity; soft-delete recovers from accidental `terraform destroy`. |
| WIF for CI | Plan SA on every PR; Apply SA only via main-branch ref | Read on every PR is safe; write requires main-branch merge. |
| VPC-SC enforcement | **Dry-run** for the first 24 hours, then flip to enforced | Avoid locking ourselves out before observing real traffic patterns. |
| Bootstrap mechanism | Out-of-band shell script (gcloud) creates project + state bucket; Terraform takes over after | Chicken-and-egg: Terraform state needs a bucket; bucket needs a project. |
| Budget alert | $500/month threshold with notifications at 50%/90%/100% | Catch runaway costs early; ~$200 headroom over the ~$300/mo dev baseline. |

## Open questions (deferred)

- `prod` environment — created in Rung 1 cut-over, after the first dev preview customer engagement.
- VPC-SC flip from dry-run to enforced — separate operational task, not a plan.
- AlloyDB high-availability + read replica — Rung 1, when SLOs require it.
- Terraform CI apply — currently humans-only; CI apply lands when the test surface is large enough to need it.

## Consequences

- All Phase 1 services (Plans #2-#4) can deploy to `dev` immediately.
- ~$300/month baseline cost begins ticking on the `terraform apply` date.
- `prod` environment is a separate file + separate apply, not a global "promote dev to prod" command — intentional to avoid accidental promotion.
```

- [ ] **Step 2: Commit.**

```bash
git add docs/adrs/ADR-022-rung-0-gcp-foundations.md
git commit -m "docs(adrs): add ADR-022 — Rung 0 GCP foundations decisions"
```

---

## Task 15: DEVLOG + README updates

**Files:**
- Modify: `DEVLOG.md`
- Modify: `README.md`

- [ ] **Step 1: DEVLOG entry.**

Append to `DEVLOG.md`:

```markdown
---

## 2026-MM-DD — `@lead-eng` — INFRA

**Action:** Rung 0 GCP foundations applied.

Executed `docs/superpowers/plans/2026-05-22-rung-0-gcp-foundations.md`. ADR-016 resolved to `me-central1`. ADR-022 captures decisions.

**Created:**
- GCP project `<PROJECT_ID>` (UAE region).
- VPC `finn-vpc` with primary subnet, Cloud NAT, PSA for AlloyDB, Serverless VPC Access connector.
- AlloyDB Postgres 16 cluster `finn-cluster` with primary instance (2 vCPU).
- KMS keyring `finn-keyring` + state-bucket CMEK key.
- Secret Manager containers for AlloyDB passwords.
- Workload Identity Federation pool + GHA plan/apply service accounts.
- Per-service runtime SAs (`sa-identity`, `sa-audit`, `sa-cfo-orchestrator`, `sa-web`).
- VPC-SC perimeter (dry-run mode for first 24h).
- Budget alert at $500/month.
- `infra-plan.yml` GHA workflow.

**Smoke test:** all 7 `gcloud` checks in Task 13 Step 7 passed.

**Cost commit:** ~$300/month baseline starts on this date.

**Next:** Plan #2 — Identity service: WorkOS + AlloyDB persistence (replaces in-memory `services/identity`).
```

- [ ] **Step 2: README — point at the live environment.**

Modify `README.md`. In the "Status" section, add a new paragraph at the end of the section:

```markdown
**Rung 0 environment live.** UAE GCP dev project provisioned via Terraform on 2026-MM-DD. See [`docs/adrs/ADR-022-rung-0-gcp-foundations.md`](docs/adrs/ADR-022-rung-0-gcp-foundations.md) for what was created and [`infra/README.md`](infra/README.md) for how to operate it.
```

- [ ] **Step 3: Commit.**

```bash
git add DEVLOG.md README.md
git commit -m "docs(devlog): record Rung 0 GCP foundations apply"
```

---

## Task 16: Push branch + open PR

**Files:** none (git only)

- [ ] **Step 1: Push the branch.**

```bash
git push -u origin <branch-name>
```

- [ ] **Step 2: Open the PR.**

Title: `feat(infra): Rung 0 GCP foundations — UAE dev environment`

Body — use the repo PR template. Key points:
- Implements `docs/superpowers/plans/2026-05-22-rung-0-gcp-foundations.md`.
- Resolves ADR-016 → `me-central1`; adds ADR-022.
- Cost commit: ~$300/month dev baseline.
- Test plan: bootstrap.sh + `terraform plan` + `terraform apply` + 7 smoke tests (all in the plan).
- Tag two reviewers per CONTRIBUTING.md (Phase 1 high-risk paths: this touches the foundation for `identity`, `audit`, `cfo-orchestrator`).

---

## Done condition

After all 16 tasks land:

- `terraform plan` in `infra/envs/dev/` shows no drift.
- All 7 `gcloud` smoke tests pass.
- A new PR touching `infra/**` triggers `infra-plan.yml` and posts a plan comment.
- Plans #2, #3, #4 are unblocked.
- DEVLOG records the apply date and cost-commit.
- Rung 0 exit gate ("Hello, tenant" round-trip) is **NOT yet met** — that requires Plans #2-#4. This plan only provisions the empty environment.
