# AlloyDB Primary cluster with private IP only (no public IP).
# RLS is enabled per-table by the application migrations (Plans #2, #3).

resource "google_alloydb_cluster" "primary" {
  project    = var.project_id
  location   = var.region
  cluster_id = var.cluster_name
  network_config {
    network = var.vpc_self_link
  }
  database_version = "POSTGRES_16"

  initial_user {
    user     = "postgres"
    password = data.google_secret_manager_secret_version.postgres_password.secret_data
  }

  deletion_policy = "DEFAULT"
}

resource "google_alloydb_instance" "primary" {
  cluster       = google_alloydb_cluster.primary.name
  instance_id   = "${var.cluster_name}-primary"
  instance_type = "PRIMARY"

  machine_config {
    cpu_count = var.instance_cpu_count
  }

  database_flags = {
    "alloydb.iam_authentication" = "on"
    "log_min_duration_statement" = "500"
  }
}

data "google_secret_manager_secret_version" "postgres_password" {
  project = var.project_id
  secret  = "alloydb-postgres-password"
}

data "google_secret_manager_secret_version" "app_password" {
  project = var.project_id
  secret  = var.app_user_password_secret_id
}

resource "google_alloydb_user" "app" {
  cluster        = google_alloydb_cluster.primary.name
  user_id        = var.app_user
  user_type      = "ALLOYDB_BUILT_IN"
  password       = data.google_secret_manager_secret_version.app_password.secret_data
  database_roles = ["alloydbsuperuser"] # downgraded by Plan #2 migration to least-privilege NOBYPASSRLS role

  depends_on = [google_alloydb_instance.primary]
}
