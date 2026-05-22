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
