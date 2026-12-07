# 4HIM Logistics — Aggregate Hauling & Dispatch Management System

**4HIM Logistics** is a web-based aggregate hauling, quarry inventory, and fleet dispatch management platform built for construction operations across Cebu, Philippines. It connects construction clients and dispatch administrators through two dedicated portals—streamlining material ordering, automated dump truck allocation, 50/50 split-payment verification, live delivery tracking, and order-linked chat support.

---

## Features

### Client Portal (`index.html`)
- **Company Authentication & Persistent Sessions:** Secure client registration and sign-in with salted password hashing and `localStorage` persistence across browser sessions.
- **Aggregate Ordering & Real-Time Cost Estimator:** Order quarry materials (Washed River Sand, Crushed Gravel, Limestone Boulders, Sub-Base Course, Earthfill) by cubic meter ($\text{m}^3$) with live breakdowns of material subtotals, base truck dispatch fees, and Cebu delivery zone distance rates.
- **Automated Dump Truck Eligibility Filtering:** Automatically enables or restricts dump truck classes (Mini Dump, 6-Wheeler, 10-Wheeler, 12-Wheeler) based on selected material compatibility, load volume limits, and fleet availability.
- **50/50 Split-Payment Workflow:**
  - **Online Downpayment:** Supports GCash, Maya, and Bank Transfer with dynamic QR code cards, copyable account details, and transaction reference submission for the 50% pre-dispatch downpayment.
  - **On-Site Downpayment:** Supports cash settlement at the office/yard or via an on-site company representative prior to dispatch.
  - **Arrival Balance Tracking:** Clearly displays the remaining 50% balance due upon delivery arrival and live verification status (`Verified`, `Not Received`, or `Pending`).
- **Live Delivery Tracking Map:** Interactive Cebu delivery map showing real-time transit progress, assigned truck plate numbers, and driver details.
- **Order-Linked Chat Support:** Real-time messaging per order with unread notification badges and toast popups for dispatch updates.

### Operations & Dispatch Console (`admin.html`)
- **Isolated Admin Authentication:** Separate administrator sign-in and teammate account creation strictly isolated from customer accounts.
- **Automatic & Manual Fleet Dispatch:** Toggle between automated truck/driver assignment upon order booking or manual fleet override and status progression (`Pending`, `Dispatched`, `In Transit`, `Delivered`).
- **50/50 Payment Verification & Automated Alerts:**
  - Verify online or on-site 50% downpayments before dispatch.
  - Flag unreceived payments (**Not Received**), which highlights the status in red on the client's order card and automatically posts a notice in the order's Chat Support thread instructing the client to double-check or send proof of payment.
  - Confirm collection of the remaining 50% balance upon delivery arrival.
- **Quarry Stock & Pricing Management:** Update material unit prices ($\text{PHP}/\text{m}^3$), adjust available quarry stock, and perform quick restocks that sync immediately to the Client Portal.
- **Fleet & Driver Management:** Register new dump trucks and drivers and manage unit availability statuses.
- **Centralized Dispatch Chat Inbox:** View and reply to client support threads organized by order ID and company.

---

## Tech Stack

- **Frontend:** React, Vite
- **Icons:** Lucide React
- **State & Storage:** Browser `localStorage` with cross-tab `storage` event synchronization
- **Security:** Client-side password hashing and verification via Web Crypto API (`SHA-256`)

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
