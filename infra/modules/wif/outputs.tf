output "pool_name" { value = google_iam_workload_identity_pool.gha.name }
output "provider_name" { value = google_iam_workload_identity_pool_provider.github.name }
output "plan_sa_email" { value = google_service_account.gha_plan.email }
output "apply_sa_email" { value = google_service_account.gha_apply.email }
