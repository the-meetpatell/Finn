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
