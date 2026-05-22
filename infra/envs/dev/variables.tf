variable "project_id" { type = string }
variable "project_number" { type = string }
variable "region" {
  type    = string
  default = "me-central1"
}
variable "billing_account" { type = string }
variable "budget_notification_email" { type = string }
