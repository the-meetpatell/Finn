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
