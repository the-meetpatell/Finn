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
