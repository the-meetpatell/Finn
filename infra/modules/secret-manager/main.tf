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
