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
