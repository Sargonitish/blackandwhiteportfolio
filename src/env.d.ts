/// <reference types="astro/client" />
import type { AdminUserRecord } from "./lib/db";

declare namespace App {
  interface Locals {
    adminUser?: AdminUserRecord;
    sessionId?: string;
  }
}
