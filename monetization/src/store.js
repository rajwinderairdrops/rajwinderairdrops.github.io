/**
 * Minimal persistent store.
 *
 * A JSON file with atomic writes is enough for the volume this module handles
 * (thousands of customers, not millions) and keeps the module dependency-free.
 * Swap this file for Postgres/Supabase when you outgrow it — the interface is
 * deliberately small: get/put records, and remember which webhook events have
 * already been applied.
 */

import fs from 'node:fs';
import path from 'node:path';

export class Store {
  constructor(filePath) {
    this.filePath = filePath;
    this.data = {
      subscriptions: {}, // userId -> record
      customers: {}, // userId -> { email?, createdAt, provider? }
      licenses: {}, // licenseId -> { subject, planId, fingerprint, issuedAt, revokedAt }
      seenEvents: {}, // eventId -> appliedAt (idempotency + replay defence)
    };
    this.load();
  }

  load() {
    if (!this.filePath) return;
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      this.data = { ...this.data, ...parsed };
    } catch (err) {
      if (err.code !== 'ENOENT') throw new Error(`store unreadable: ${err.message}`);
    }
  }

  /** Write to a temp file then rename, so a crash cannot leave a truncated store. */
  save() {
    if (!this.filePath) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
    fs.renameSync(tmp, this.filePath);
  }

  // ---------------------------------------------------------------- events

  /**
   * Returns false when the event was already applied. Providers retry webhooks;
   * applying the same renewal twice would extend a subscription twice.
   */
  markEvent(eventId) {
    if (!eventId) return true; // nothing to dedupe on; caller chose not to supply one
    if (this.data.seenEvents[eventId]) return false;
    this.data.seenEvents[eventId] = new Date().toISOString();
    this.save();
    return true;
  }

  hasEvent(eventId) {
    return Boolean(this.data.seenEvents[eventId]);
  }

  // --------------------------------------------------------- subscriptions

  getSubscription(userId) {
    return this.data.subscriptions[userId] || null;
  }

  upsertSubscription(userId, patch) {
    const existing = this.data.subscriptions[userId] || { userId, createdAt: new Date().toISOString() };
    const next = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.data.subscriptions[userId] = next;
    this.save();
    return next;
  }

  // -------------------------------------------------------------- customers

  upsertCustomer(userId, patch) {
    const existing = this.data.customers[userId] || { userId, createdAt: new Date().toISOString() };
    this.data.customers[userId] = { ...existing, ...patch };
    this.save();
    return this.data.customers[userId];
  }

  getCustomer(userId) {
    return this.data.customers[userId] || null;
  }

  // --------------------------------------------------------------- licenses

  addLicense(record) {
    this.data.licenses[record.licenseId] = { ...record, issuedAt: record.issuedAt || new Date().toISOString() };
    this.save();
    return this.data.licenses[record.licenseId];
  }

  getLicense(licenseId) {
    return this.data.licenses[licenseId] || null;
  }

  revokeLicense(licenseId, reason = 'manual') {
    const rec = this.data.licenses[licenseId];
    if (!rec) return null;
    rec.revokedAt = new Date().toISOString();
    rec.revokeReason = reason;
    this.save();
    return rec;
  }

  isRevoked(licenseId) {
    const rec = this.data.licenses[licenseId];
    return Boolean(rec && rec.revokedAt);
  }

  stats() {
    return {
      subscriptions: Object.keys(this.data.subscriptions).length,
      customers: Object.keys(this.data.customers).length,
      licenses: Object.keys(this.data.licenses).length,
      events: Object.keys(this.data.seenEvents).length,
    };
  }
}
