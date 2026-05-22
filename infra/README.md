# Finn — Infrastructure

Terraform-managed UAE GCP environment for Phase 1 (read-only AI CFO).

**Region:** `me-central1` (Doha, Qatar) — see [ADR-016](../docs/adrs/ADR-016-uae-region-pending.md).
**Environments:** `dev` only at Rung 0. `prod` is added at Rung 1 cut-over.
**State backend:** GCS bucket `gs://finn-tf-state-<env>-<suffix>` in the same project, with versioning + 30-day soft-delete.

## First-time bootstrap

The state bucket has to exist before Terraform runs (chicken-and-egg). Bootstrap it via gcloud:

```bash
./bootstrap/bootstrap.sh dev
```

The script creates the project, enables minimum APIs, creates the state bucket, and prints the values to put in `envs/dev/terraform.tfvars`.

## Apply changes

```bash
cd envs/dev
cp terraform.tfvars.example terraform.tfvars
# edit terraform.tfvars with values from bootstrap output
terraform init -backend-config="bucket=<STATE_BUCKET>"
terraform plan -out=plan.tfplan
# review plan
terraform apply plan.tfplan
```

## CI behavior

- PRs touching `infra/**` trigger `.github/workflows/infra-plan.yml` which runs `terraform plan` via WIF and posts the result as a PR comment.
- Apply is run **manually from a maintainer's machine** until Rung 1 (deferred to a future plan that hardens CI applies).

## GitHub repo settings required

After the first `terraform apply`, set these in the repo's Settings → Secrets & variables → Actions:

**Variables (non-sensitive):**
- `GCP_PROJECT_ID` — from terraform output
- `GCP_PROJECT_NUMBER` — from terraform output
- `GCP_WIF_PROVIDER` — full resource name from terraform output `wif_provider_name`
- `GCP_PLAN_SA_EMAIL` — terraform output `gha_plan_sa_email`
- `GCP_STATE_BUCKET` — name of the GCS state bucket
- `BUDGET_NOTIFICATION_EMAIL` — owner email

**Secrets (sensitive):**
- `GCP_BILLING_ACCOUNT` — billing account ID
