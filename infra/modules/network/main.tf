variable "project_id" { type = string }
variable "region" { type = string }
variable "vpc_name" {
  type    = string
  default = "finn-vpc"
}
variable "subnet_cidr" {
  type    = string
  default = "10.10.0.0/20"
}
variable "psa_cidr" {
  type        = string
  default     = "10.20.0.0/16"
  description = "Private Service Access range for AlloyDB."
}
variable "connector_cidr" {
  type        = string
  default     = "10.30.0.0/28"
  description = "Serverless VPC Access connector range (/28 minimum)."
}

resource "google_compute_network" "vpc" {
  project                 = var.project_id
  name                    = var.vpc_name
  auto_create_subnetworks = false
  routing_mode            = "REGIONAL"
}

resource "google_compute_subnetwork" "primary" {
  project                  = var.project_id
  name                     = "${var.vpc_name}-primary"
  network                  = google_compute_network.vpc.id
  region                   = var.region
  ip_cidr_range            = var.subnet_cidr
  private_ip_google_access = true

  log_config {
    aggregation_interval = "INTERVAL_5_SEC"
    flow_sampling        = 0.5
    metadata             = "INCLUDE_ALL_METADATA"
  }
}

resource "google_compute_global_address" "psa" {
  project       = var.project_id
  name          = "${var.vpc_name}-psa"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = google_compute_network.vpc.id
  address       = split("/", var.psa_cidr)[0]
}

resource "google_service_networking_connection" "psa" {
  network                 = google_compute_network.vpc.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.psa.name]
}

resource "google_compute_router" "router" {
  project = var.project_id
  name    = "${var.vpc_name}-router"
  region  = var.region
  network = google_compute_network.vpc.id
}

resource "google_compute_router_nat" "nat" {
  project                            = var.project_id
  name                               = "${var.vpc_name}-nat"
  router                             = google_compute_router.router.name
  region                             = var.region
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"

  log_config {
    enable = true
    filter = "ERRORS_ONLY"
  }
}

resource "google_vpc_access_connector" "connector" {
  project        = var.project_id
  name           = "finn-cr-connector"
  region         = var.region
  network        = google_compute_network.vpc.name
  ip_cidr_range  = var.connector_cidr
  min_throughput = 200
  max_throughput = 300
}
