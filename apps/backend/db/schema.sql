CREATE TABLE IF NOT EXISTS contact_inquiries (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  topic VARCHAR(80) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_contact_inquiries_created_at (created_at)
);

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) NOT NULL PRIMARY KEY,
  username VARCHAR(32) NOT NULL UNIQUE,
  email VARCHAR(254) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer', 'staff', 'admin') NOT NULL DEFAULT 'customer',
  status ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
  email_verified_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role_status (role, status)
);

CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_sessions_user (user_id),
  INDEX idx_user_sessions_expiry (expires_at),
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS auth_login_attempts (
  identifier_hash CHAR(64) NOT NULL PRIMARY KEY,
  failed_attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  window_started_at TIMESTAMP NOT NULL,
  locked_until TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS properties (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  nickname VARCHAR(80) NOT NULL,
  property_type ENUM('house', 'apartment', 'other') NOT NULL,
  address VARCHAR(255) NOT NULL,
  city VARCHAR(80) NOT NULL,
  area_sqft INT UNSIGNED NULL,
  notes VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_properties_user_created (user_id, created_at),
  CONSTRAINT fk_properties_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS property_documents (
  id CHAR(36) NOT NULL PRIMARY KEY,
  property_id CHAR(36) NOT NULL,
  uploaded_by CHAR(36) NOT NULL,
  original_name VARCHAR(180) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  encrypted_content LONGBLOB NOT NULL,
  nonce BINARY(12) NOT NULL,
  auth_tag BINARY(16) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_property_documents_property (property_id),
  CONSTRAINT fk_property_documents_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE CASCADE,
  CONSTRAINT fk_property_documents_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS insurance_policies (
  id CHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  slug VARCHAR(140) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  annual_premium DECIMAL(12,2) NOT NULL,
  coverage_details JSON NOT NULL,
  status ENUM('draft', 'published', 'inactive') NOT NULL DEFAULT 'draft',
  created_by CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_insurance_policies_status (status),
  CONSTRAINT fk_insurance_policies_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS insurance_applications (
  id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  property_id CHAR(36) NOT NULL,
  policy_id CHAR(36) NOT NULL,
  household_type ENUM('single', 'family', 'parents') NOT NULL,
  status ENUM('pending', 'under_review', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  admin_notes TEXT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_applications_status_date (status, submitted_at),
  INDEX idx_applications_user (user_id),
  CONSTRAINT fk_applications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_applications_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE RESTRICT,
  CONSTRAINT fk_applications_policy FOREIGN KEY (policy_id) REFERENCES insurance_policies(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS application_audit_events (
  id CHAR(36) NOT NULL PRIMARY KEY,
  application_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  previous_status VARCHAR(24) NOT NULL,
  next_status VARCHAR(24) NOT NULL,
  note VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_application_audit_date (application_id, created_at),
  CONSTRAINT fk_application_audit_application FOREIGN KEY (application_id) REFERENCES insurance_applications(id) ON DELETE CASCADE,
  CONSTRAINT fk_application_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS issued_policies (
  id CHAR(36) NOT NULL PRIMARY KEY,
  policy_number VARCHAR(32) NOT NULL UNIQUE,
  application_id CHAR(36) NOT NULL UNIQUE,
  user_id CHAR(36) NOT NULL,
  property_id CHAR(36) NOT NULL,
  policy_id CHAR(36) NOT NULL,
  annual_premium DECIMAL(12,2) NOT NULL,
  coverage_starts DATE NOT NULL,
  coverage_ends DATE NOT NULL,
  status ENUM('active', 'scheduled', 'expired', 'cancelled') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_issued_policies_user_status (user_id, status),
  CONSTRAINT fk_issued_policy_application FOREIGN KEY (application_id) REFERENCES insurance_applications(id) ON DELETE RESTRICT,
  CONSTRAINT fk_issued_policy_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_issued_policy_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE RESTRICT,
  CONSTRAINT fk_issued_policy_catalog FOREIGN KEY (policy_id) REFERENCES insurance_policies(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS claims (
  id CHAR(36) NOT NULL PRIMARY KEY,
  reference_number VARCHAR(24) NOT NULL UNIQUE,
  user_id CHAR(36) NOT NULL,
  property_id CHAR(36) NOT NULL,
  issued_policy_id CHAR(36) NOT NULL,
  incident_type VARCHAR(80) NOT NULL,
  incident_date DATE NOT NULL,
  description TEXT NOT NULL,
  estimated_loss DECIMAL(12,2) NULL,
  status ENUM('submitted', 'under_review', 'needs_information', 'approved', 'rejected', 'paid') NOT NULL DEFAULT 'submitted',
  admin_notes TEXT NULL,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_claims_status_date (status, submitted_at),
  INDEX idx_claims_user_date (user_id, submitted_at),
  CONSTRAINT fk_claims_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_claims_property FOREIGN KEY (property_id) REFERENCES properties(id) ON DELETE RESTRICT,
  CONSTRAINT fk_claims_policy FOREIGN KEY (issued_policy_id) REFERENCES issued_policies(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS claim_documents (
  id CHAR(36) NOT NULL PRIMARY KEY,
  claim_id CHAR(36) NOT NULL,
  uploaded_by CHAR(36) NOT NULL,
  original_name VARCHAR(180) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  encrypted_content LONGBLOB NOT NULL,
  nonce BINARY(12) NOT NULL,
  auth_tag BINARY(16) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_claim_documents_claim (claim_id),
  CONSTRAINT fk_claim_documents_claim FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_documents_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS annual_payments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  reference_number VARCHAR(24) NOT NULL UNIQUE,
  user_id CHAR(36) NOT NULL,
  policy_id CHAR(36) NOT NULL,
  application_id CHAR(36) NULL,
  issued_policy_id CHAR(36) NULL,
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'PKR',
  status ENUM('pending', 'paid', 'overdue', 'cancelled', 'rejected') NOT NULL DEFAULT 'pending',
  provider_reference VARCHAR(120) NULL,
  paid_at TIMESTAMP NULL,
  reviewed_by CHAR(36) NULL,
  reviewed_at TIMESTAMP NULL,
  admin_note VARCHAR(1000) NULL,
  due_at DATE NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE INDEX uq_payments_application (application_id),
  UNIQUE INDEX uq_payments_issued_policy_due (issued_policy_id, due_at),
  INDEX idx_payments_status_due (status, due_at),
  INDEX idx_payments_user_due (user_id, due_at),
  CONSTRAINT fk_annual_payments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_annual_payments_policy FOREIGN KEY (policy_id) REFERENCES insurance_policies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_annual_payments_application FOREIGN KEY (application_id) REFERENCES insurance_applications(id) ON DELETE RESTRICT,
  CONSTRAINT fk_annual_payments_issued_policy FOREIGN KEY (issued_policy_id) REFERENCES issued_policies(id) ON DELETE RESTRICT,
  CONSTRAINT fk_annual_payments_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS payment_documents (
  id CHAR(36) NOT NULL PRIMARY KEY,
  payment_id CHAR(36) NOT NULL,
  uploaded_by CHAR(36) NOT NULL,
  original_name VARCHAR(180) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  byte_size INT UNSIGNED NOT NULL,
  encrypted_content LONGBLOB NOT NULL,
  nonce BINARY(12) NOT NULL,
  auth_tag BINARY(16) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_payment_documents_payment (payment_id),
  CONSTRAINT fk_payment_documents_payment FOREIGN KEY (payment_id) REFERENCES annual_payments(id) ON DELETE CASCADE,
  CONSTRAINT fk_payment_documents_user FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS payment_audit_events (
  id CHAR(36) NOT NULL PRIMARY KEY,
  payment_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  previous_status VARCHAR(24) NOT NULL,
  next_status VARCHAR(24) NOT NULL,
  note VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_payment_audit_payment_date (payment_id, created_at),
  CONSTRAINT fk_payment_audit_payment FOREIGN KEY (payment_id) REFERENCES annual_payments(id) ON DELETE CASCADE,
  CONSTRAINT fk_payment_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS policy_issuance_audit_events (
  id CHAR(36) NOT NULL PRIMARY KEY,
  issued_policy_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  note VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_policy_issuance_audit_policy_date (issued_policy_id, created_at),
  CONSTRAINT fk_policy_issuance_audit_policy FOREIGN KEY (issued_policy_id) REFERENCES issued_policies(id) ON DELETE CASCADE,
  CONSTRAINT fk_policy_issuance_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS claim_audit_events (
  id CHAR(36) NOT NULL PRIMARY KEY,
  claim_id CHAR(36) NOT NULL,
  actor_id CHAR(36) NOT NULL,
  previous_status VARCHAR(32) NOT NULL,
  next_status VARCHAR(32) NOT NULL,
  note VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_claim_audit_claim_date (claim_id, created_at),
  CONSTRAINT fk_claim_audit_claim FOREIGN KEY (claim_id) REFERENCES claims(id) ON DELETE CASCADE,
  CONSTRAINT fk_claim_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS website_content (
  content_key VARCHAR(80) NOT NULL PRIMARY KEY,
  content_value JSON NOT NULL,
  updated_by CHAR(36) NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_website_content_editor FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS website_publications (
  id CHAR(36) NOT NULL PRIMARY KEY,
  content_type ENUM('post', 'event') NOT NULL,
  title VARCHAR(180) NOT NULL,
  slug VARCHAR(200) NOT NULL UNIQUE,
  summary VARCHAR(500) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  image_url VARCHAR(2048) NULL,
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
  published_at TIMESTAMP NULL,
  event_start_at DATETIME NULL,
  event_end_at DATETIME NULL,
  created_by CHAR(36) NOT NULL,
  updated_by CHAR(36) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_website_publications_type_status (content_type, status, published_at),
  CONSTRAINT fk_website_publications_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_website_publications_editor FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS inquiry_workflows (
  inquiry_id CHAR(36) NOT NULL PRIMARY KEY,
  status ENUM('open', 'in_progress', 'resolved') NOT NULL DEFAULT 'open',
  assigned_to CHAR(36) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_inquiry_workflows_inquiry FOREIGN KEY (inquiry_id) REFERENCES contact_inquiries(id) ON DELETE CASCADE,
  CONSTRAINT fk_inquiry_workflows_assignee FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS inquiry_replies (
  id CHAR(36) NOT NULL PRIMARY KEY,
  inquiry_id CHAR(36) NOT NULL,
  author_id CHAR(36) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_inquiry_replies_inquiry_date (inquiry_id, created_at),
  CONSTRAINT fk_inquiry_replies_inquiry FOREIGN KEY (inquiry_id) REFERENCES contact_inquiries(id) ON DELETE CASCADE,
  CONSTRAINT fk_inquiry_replies_author FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE RESTRICT
);
