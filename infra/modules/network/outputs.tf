output "vpc_id" { value = google_compute_network.vpc.id }
output "vpc_self_link" { value = google_compute_network.vpc.self_link }
output "subnet_self_link" { value = google_compute_subnetwork.primary.self_link }
output "psa_connection" { value = google_service_networking_connection.psa.network }
output "connector_id" { value = google_vpc_access_connector.connector.id }
output "connector_name" { value = google_vpc_access_connector.connector.name }
