output "cluster_id" { value = google_alloydb_cluster.primary.cluster_id }
output "cluster_name" { value = google_alloydb_cluster.primary.name }
output "instance_id" { value = google_alloydb_instance.primary.instance_id }
output "instance_uri" { value = google_alloydb_instance.primary.uri }
output "ip_address" { value = google_alloydb_instance.primary.ip_address }
