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
