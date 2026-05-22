module "project" {
  source                    = "../../modules/project"
  project_id                = var.project_id
  billing_account           = var.billing_account
  budget_notification_email = var.budget_notification_email
}

module "network" {
  source     = "../../modules/network"
  project_id = var.project_id
  region     = var.region

  depends_on = [module.project]
}

module "kms" {
  source     = "../../modules/kms"
  project_id = var.project_id
  region     = var.region

  depends_on = [module.project]
}

module "secret_manager" {
  source     = "../../modules/secret-manager"
  project_id = var.project_id
  region     = var.region

  depends_on = [module.project]
}

module "alloydb" {
  source                      = "../../modules/alloydb"
  project_id                  = var.project_id
  region                      = var.region
  vpc_self_link               = module.network.vpc_self_link
  app_user_password_secret_id = "alloydb-app-password" # gitleaks:allow — Secret Manager secret ID, not a value

  depends_on = [
    module.network,
    module.secret_manager,
  ]
}

module "wif" {
  source     = "../../modules/wif"
  project_id = var.project_id

  depends_on = [module.project]
}

module "cloud_run_iam" {
  source     = "../../modules/cloud-run-iam"
  project_id = var.project_id

  depends_on = [module.project]
}

module "vpc_sc" {
  source          = "../../modules/vpc-sc"
  project_id      = var.project_id
  project_number  = var.project_number
  billing_account = var.billing_account
  apply_sa_email  = module.wif.apply_sa_email
  dry_run         = true

  depends_on = [module.wif]
}
