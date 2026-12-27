-- ============================================================================
-- ReadySphere Phase 7 — Enum Extension Prerequisites
-- Migration: 20261214000000_phase7_membership_status_enum.sql
--
-- Scope (executed in its own committed transaction BEFORE 20261214000001):
--   Extend public.membership_status enum with 'pending' and 'rejected' so
--   subsequent Phase 7 functions referencing 'pending'::public.membership_status
--   never encounter PostgreSQL SQLSTATE 55P04 in a single migration transaction.
-- ============================================================================

ALTER TYPE public.membership_status ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE public.membership_status ADD VALUE IF NOT EXISTS 'rejected';
