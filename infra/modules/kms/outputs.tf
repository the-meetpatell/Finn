output "keyring_id" { value = google_kms_key_ring.main.id }
output "keyring_name" { value = google_kms_key_ring.main.name }
output "state_bucket_key_id" { value = google_kms_crypto_key.state_bucket.id }
