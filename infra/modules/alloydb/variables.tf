variable "project_id" { type = string }
variable "region" { type = string }
variable "vpc_self_link" { type = string }
variable "cluster_name" {
  type    = string
  default = "finn-cluster"
}
variable "app_user" {
  type    = string
  default = "app"
}
variable "app_user_password_secret_id" {
  type        = string
  description = "Secret Manager secret ID holding the app user's password."
}
variable "instance_cpu_count" {
  type    = number
  default = 2
}
