# Design Document: Progressive Web App (PWA) Implementation

**Version:** 1.0  
**Status:** Proposed  
**Author:** Design Team  
**Date:** November 10, 2025  
**Related Issues:** N/A  
**Target Release:** 1.8.0

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Background & Motivation](#background--motivation)
3. [Goals & Non-Goals](#goals--non-goals)
4. [PWA Requirements](#pwa-requirements)
5. [Design Overview](#design-overview)
6. [Detailed Design](#detailed-design)
7. [Service Worker Architecture](#service-worker-architecture)
8. [Manifest Configuration](#manifest-configuration)
9. [Offline Strategy](#offline-strategy)
10. [Push Notifications](#push-notifications)
11. [Installation Experience](#installation-experience)
12. [Performance Optimizations](#performance-optimizations)
13. [Implementation Plan](#implementation-plan)
14. [Testing Strategy](#testing-strategy)
15. [Browser Compatibility](#browser-compatibility)
16. [Security Considerations](#security-considerations)
17. [Deployment Strategy](#deployment-strategy)
18. [Success Metrics](#success-metrics)

---

## Executive Summary

This design document outlines the implementation of Progressive Web App (PWA) capabilities for Gathio, transforming the web application into an installable, app-like experience on mobile and desktop devices. 

**Key PWA Features:**
- **Installability**: Add to home screen on iOS, Android, and desktop
- **Offline Support**: View cached events without internet connection
- **Push Notifications**: Receive event reminders and updates (opt-in)
- **App-like Experience**: Full-screen mode, splash screen, app icons
- **Performance**: Fast loading with intelligent caching strategies
- **Background Sync**: Queue actions when offline, sync when online

This maintains Gathio's privacy-first approach while significantly improving mobile user experience and engagement.

---

## Background & Motivation

### Current State

Gathio is a traditional web application that:
- Requires internet connection for all functionality
- Loads fresh from server on every visit
- Lacks native app features (push notifications, offline access)
- Can be accessed via browser but not installed as an app
- Has a basic web manifest (incomplete)

### Problems with Current Implementation

1. **No Offline Access**: Users can't view event details without internet
2. **Slow Repeated Visits**: No caching means full reload every time
3. **Limited Engagement**: No push notifications for event updates
4. **Mobile UX**: Browser chrome takes up valuable screen space
5. **Discovery**: Hard to return to specific events (no home screen shortcut)
6. **Connectivity Issues**: No graceful degradation for poor networks

### User Stories

**As a mobile user**, I want to:
- Install Gathio as an app on my phone's home screen
- View event details offline (when on subway, airplane, etc.)
- Receive push notifications for event reminders and updates
- Have a full-screen, app-like experience
- Quickly access my RSVP'd events without searching

**As an event organizer**, I want:
- Attendees to receive reliable notifications even if they close the browser
- Better engagement through push notifications
- Faster page loads for better user experience
- My events accessible even in low-connectivity areas

**As a developer**, I want:
- Leverage modern web capabilities without native app development
- Maintain single codebase for web and "app"
- Improve performance through intelligent caching
- Reduce server load with client-side caching

---

## Goals & Non-Goals

### Goals

1. ✅ Meet PWA criteria for Chrome, Safari, Firefox, Edge
2. ✅ Enable "Add to Home Screen" on mobile and desktop
3. ✅ Implement offline-first strategy for event viewing
4. ✅ Add push notification support for event reminders
5. ✅ Improve page load performance with service worker caching
6. ✅ Provide full-screen app experience
7. ✅ Maintain privacy-first approach (opt-in notifications)
8. ✅ Support background sync for offline RSVP actions
9. ✅ Create engaging install prompts and UX

### Non-Goals

1. ❌ Native mobile apps (iOS/Android)
2. ❌ Complex offline editing (events, comments)
3. ❌ P2P sync or mesh networking
4. ❌ Native device integrations (contacts, calendar)
5. ❌ App store distribution (web-only)
6. ❌ Offline ActivityPub federation

---

## PWA Requirements

### Baseline PWA Criteria

To be recognized as a PWA by browsers, Gathio must meet:

1. **HTTPS**: ✅ Already required for ActivityPub
2. **Web App Manifest**: Upgrade existing manifest
3. **Service Worker**: Implement with caching strategies
4. **Responsive Design**: ✅ Already implemented
5. **Icons**: Add various sizes for different platforms
6. **Start URL**: Configure app entry point
7. **Display Mode**: Set to "standalone" or "fullscreen"
8. **Theme Color**: Match Gathio branding

### Platform-Specific Requirements

**iOS (Safari):**
- Apple touch icons
- Status bar styling
- Splash screen images (various sizes)
- PWA not fully featured on iOS (no push notifications yet)

**Android (Chrome):**
- Maskable icons for adaptive icons
- Web app install banners
- Full push notification support

**Desktop (Chrome/Edge):**
- Window controls overlay
- Shortcut icons
- Rich install UI

---

## Design Overview

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser Layer                           │
│  - Install prompt handling                                   │
│  - Push notification permissions                             │
│  - Background sync registration                              │
└───────────────────┬─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│                  Service Worker                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Lifecycle Management                                │   │
│  │  - Install: Cache shell assets                       │   │
│  │  - Activate: Clean old caches                        │   │
│  │  - Fetch: Intercept requests                         │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Caching Strategies                                  │   │
│  │  - Cache First: Static assets, images               │   │
│  │  - Network First: Event data, dynamic content       │   │
│  │  - Stale While Revalidate: Fonts, CSS               │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Push Notification Handler                           │   │
│  │  - Receive push events                               │   │
│  │  - Display notifications                             │   │
│  │  - Handle notification clicks                        │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Background Sync                                     │   │
│  │  - Queue RSVP actions                                │   │
│  │  - Sync when connection restored                     │   │
│  └──────────────────────────────────────────────────────┘   │
└───────────────────┬─────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────┐
│                    Cache Storage (IndexedDB)                 │
│  - Shell cache (HTML, CSS, JS)                              │
│  - Event data cache                                          │
│  - Image cache                                               │
│  - Background sync queue                                     │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                  Server Components (NEW)                     │
│  - Push notification service                                 │
│  - VAPID key management                                      │
│  - Subscription management                                   │
│  - Web Push protocol implementation                          │
└─────────────────────────────────────────────────────────────┘
```

---

## Detailed Design

### 1. Service Worker Structure

**File Location**: `/public/sw.js`

```javascript
// Service Worker Version
const CACHE_VERSION = 'v1.8.0';
const SHELL_CACHE = `gathio-shell-${CACHE_VERSION}`;
const DATA_CACHE = `gathio-data-${CACHE_VERSION}`;
const IMAGE_CACHE = `gathio-images-${CACHE_VERSION}`;

// Assets to cache on install
const SHELL_ASSETS = [
    '/',
    '/css/bootstrap.min.css',
    '/css/bootstrap-grid.min.css',
    '/css/style.css',
    '/css/fontawesome.css',
    '/js/bootstrap.bundle.min.js',
    '/js/jquery-3.4.1.min.js',
    '/js/moment.js',
    '/js/moment-timezone.js',
    '/js/util.js',
    '/fonts/fredoka-v14.woff2',
    '/images/gathio-logo.svg',
    '/offline.html'  // Offline fallback page
];

// Install event - cache shell assets
self.addEventListener('install', (event) => {
    console.log('[SW] Installing service worker...');
    
    event.waitUntil(
        caches.open(SHELL_CACHE)
            .then((cache) => {
                console.log('[SW] Caching shell assets');
                return cache.addAll(SHELL_ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// Activate event - clean old caches
self.addEventListener('activate', (event) => {
    console.log('[SW] Activating service worker...');
    
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames
                    .filter((cacheName) => {
                        return cacheName.startsWith('gathio-') && 
                               !cacheName.includes(CACHE_VERSION);
                    })
                    .map((cacheName) => {
                        console.log('[SW] Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    })
            );
        })
        .then(() => self.clients.claim())
    );
});

// Fetch event - implement caching strategies
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    
    // Skip non-GET requests
    if (request.method !== 'GET') {
        return;
    }
    
    // API calls - Network First
    if (url.pathname.startsWith('/api/') || 
        url.pathname.match(/^\/[a-zA-Z0-9_]+$/)) {  // Event IDs
        event.respondWith(networkFirst(request, DATA_CACHE));
        return;
    }
    
    // Images - Cache First
    if (url.pathname.startsWith('/events/') || 
        url.pathname.match(/\.(jpg|jpeg|png|gif|webp|svg)$/)) {
        event.respondWith(cacheFirst(request, IMAGE_CACHE));
        return;
    }
    
    // Static assets - Stale While Revalidate
    if (SHELL_ASSETS.includes(url.pathname)) {
        event.respondWith(staleWhileRevalidate(request, SHELL_CACHE));
        return;
    }
    
    // Everything else - Network First with offline fallback
    event.respondWith(
        fetch(request)
            .catch(() => {
                return caches.match('/offline.html');
            })
    );
});

// Push notification event
self.addEventListener('push', (event) => {
    console.log('[SW] Push notification received');
    
    const data = event.data ? event.data.json() : {};
    const title = data.title || 'Gathio';
    const options = {
        body: data.body || 'You have a new notification',
        icon: '/images/icon-192.png',
        badge: '/images/badge-72.png',
        tag: data.tag || 'default',
        data: {
            url: data.url || '/',
            eventId: data.eventId
        },
        actions: data.actions || [],
        requireInteraction: data.requireInteraction || false
    };
    
    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
    console.log('[SW] Notification clicked');
    
    event.notification.close();
    
    const urlToOpen = event.notification.data.url || '/';
    
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true })
            .then((clientList) => {
                // Check if window is already open
                for (const client of clientList) {
                    if (client.url === urlToOpen && 'focus' in client) {
                        return client.focus();
                    }
                }
                // Open new window
                if (clients.openWindow) {
                    return clients.openWindow(urlToOpen);
                }
            })
    );
});

// Background sync event
self.addEventListener('sync', (event) => {
    console.log('[SW] Background sync triggered:', event.tag);
    
    if (event.tag === 'sync-rsvp') {
        event.waitUntil(syncRSVPs());
    }
});

// Caching Strategies

async function cacheFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    
    if (cached) {
        return cached;
    }
    
    try {
        const response = await fetch(request);
        if (response.ok) {
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        console.error('[SW] Cache first failed:', error);
        throw error;
    }
}

async function networkFirst(request, cacheName, timeout = 3000) {
    const cache = await caches.open(cacheName);
    
    try {
        const response = await Promise.race([
            fetch(request),
            new Promise((_, reject) => 
                setTimeout(() => reject(new Error('timeout')), timeout)
            )
        ]);
        
        if (response.ok) {
            cache.put(request, response.clone());
        }
        return response;
    } catch (error) {
        console.log('[SW] Network first falling back to cache:', error);
        const cached = await cache.match(request);
        if (cached) {
            return cached;
        }
        throw error;
    }
}

async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    
    const fetchPromise = fetch(request).then((response) => {
        if (response.ok) {
            cache.put(request, response.clone());
        }
        return response;
    });
    
    return cached || fetchPromise;
}

// Background Sync Helper
async function syncRSVPs() {
    const db = await openDB();
    const tx = db.transaction('rsvp-queue', 'readonly');
    const store = tx.objectStore('rsvp-queue');
    const queue = await store.getAll();
    
    for (const item of queue) {
        try {
            const response = await fetch(item.url, {
                method: item.method,
                headers: item.headers,
                body: JSON.stringify(item.body)
            });
            
            if (response.ok) {
                // Remove from queue
                const deleteTx = db.transaction('rsvp-queue', 'readwrite');
                await deleteTx.objectStore('rsvp-queue').delete(item.id);
            }
        } catch (error) {
            console.error('[SW] Sync failed for:', item, error);
        }
    }
}

// IndexedDB helper
function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('gathio-db', 1);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains('rsvp-queue')) {
                db.createObjectStore('rsvp-queue', { keyPath: 'id' });
            }
        };
    });
}
```

### 2. Service Worker Registration

**File**: `/public/js/pwa.js`

```javascript
// PWA initialization and service worker registration
(function() {
    'use strict';
    
    // Check for service worker support
    if (!('serviceWorker' in navigator)) {
        console.log('Service workers not supported');
        return;
    }
    
    // Register service worker
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' })
            .then((registration) => {
                console.log('SW registered:', registration.scope);
                
                // Check for updates every hour
                setInterval(() => {
                    registration.update();
                }, 3600000);
                
                // Listen for updates
                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && 
                            navigator.serviceWorker.controller) {
                            // New version available
                            showUpdateNotification();
                        }
                    });
                });
            })
            .catch((error) => {
                console.error('SW registration failed:', error);
            });
    });
    
    // Install prompt handling
    let deferredPrompt;
    
    window.addEventListener('beforeinstallprompt', (e) => {
        console.log('Install prompt available');
        e.preventDefault();
        deferredPrompt = e;
        
        // Show custom install button
        showInstallButton();
    });
    
    function showInstallButton() {
        const installBtn = document.getElementById('pwa-install-btn');
        if (!installBtn) return;
        
        installBtn.style.display = 'block';
        
        installBtn.addEventListener('click', async () => {
            if (!deferredPrompt) return;
            
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            
            console.log('Install prompt outcome:', outcome);
            
            if (outcome === 'accepted') {
                installBtn.style.display = 'none';
            }
            
            deferredPrompt = null;
        });
    }
    
    // Track installation
    window.addEventListener('appinstalled', () => {
        console.log('PWA installed successfully');
        
        // Track analytics
        if (typeof gtag !== 'undefined') {
            gtag('event', 'pwa_install');
        }
        
        // Hide install button
        const installBtn = document.getElementById('pwa-install-btn');
        if (installBtn) {
            installBtn.style.display = 'none';
        }
    });
    
    // Push notification setup
    function initializePushNotifications() {
        if (!('PushManager' in window)) {
            console.log('Push notifications not supported');
            return;
        }
        
        // Check current subscription
        navigator.serviceWorker.ready.then((registration) => {
            registration.pushManager.getSubscription()
                .then((subscription) => {
                    const isSubscribed = subscription !== null;
                    updatePushButton(isSubscribed);
                });
        });
    }
    
    async function subscribeToPush() {
        const registration = await navigator.serviceWorker.ready;
        
        try {
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
            });
            
            // Send subscription to server
            await fetch('/api/push/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(subscription)
            });
            
            console.log('Push subscription successful');
            updatePushButton(true);
        } catch (error) {
            console.error('Push subscription failed:', error);
        }
    }
    
    async function unsubscribeFromPush() {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        
        if (subscription) {
            await subscription.unsubscribe();
            
            // Notify server
            await fetch('/api/push/unsubscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ endpoint: subscription.endpoint })
            });
            
            updatePushButton(false);
        }
    }
    
    function updatePushButton(isSubscribed) {
        const pushBtn = document.getElementById('push-notification-btn');
        if (!pushBtn) return;
        
        pushBtn.textContent = isSubscribed ? 
            'Disable Notifications' : 
            'Enable Notifications';
        
        pushBtn.onclick = isSubscribed ? 
            unsubscribeFromPush : 
            subscribeToPush;
    }
    
    function urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
            .replace(/\-/g, '+')
            .replace(/_/g, '/');
        
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }
    
    function showUpdateNotification() {
        const updateBanner = document.createElement('div');
        updateBanner.className = 'update-banner';
        updateBanner.innerHTML = `
            <div class="update-banner-content">
                <span>A new version of Gathio is available!</span>
                <button id="update-reload-btn" class="btn btn-sm btn-primary">
                    Update Now
                </button>
            </div>
        `;
        
        document.body.appendChild(updateBanner);
        
        document.getElementById('update-reload-btn').addEventListener('click', () => {
            window.location.reload();
        });
    }
    
    // Background sync for RSVP
    async function queueRSVP(eventId, data) {
        const db = await openDB();
        const tx = db.transaction('rsvp-queue', 'readwrite');
        const store = tx.objectStore('rsvp-queue');
        
        await store.add({
            id: Date.now(),
            url: `/attendevent/${eventId}`,
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: data,
            timestamp: new Date()
        });
        
        // Register sync
        if ('sync' in registration) {
            await registration.sync.register('sync-rsvp');
        }
    }
    
    // Initialize push notifications
    initializePushNotifications();
    
    // Expose global functions
    window.gathioPWA = {
        subscribeToPush,
        unsubscribeFromPush,
        queueRSVP
    };
    
})();
```

---

## Manifest Configuration

### Enhanced Web App Manifest

**File**: `/public/manifest.json`

```json
{
    "name": "Gathio - Privacy-first event hosting",
    "short_name": "Gathio",
    "description": "Create and manage events, RSVP, and connect via the Fediverse",
    "start_url": "/?source=pwa",
    "scope": "/",
    "display": "standalone",
    "orientation": "portrait-primary",
    "theme_color": "#8b5cf6",
    "background_color": "#ffffff",
    "categories": ["social", "productivity", "lifestyle"],
    "lang": "en",
    "dir": "ltr",
    
    "icons": [
        {
            "src": "/images/icon-72.png",
            "sizes": "72x72",
            "type": "image/png"
        },
        {
            "src": "/images/icon-96.png",
            "sizes": "96x96",
            "type": "image/png"
        },
        {
            "src": "/images/icon-128.png",
            "sizes": "128x128",
            "type": "image/png"
        },
        {
            "src": "/images/icon-144.png",
            "sizes": "144x144",
            "type": "image/png"
        },
        {
            "src": "/images/icon-152.png",
            "sizes": "152x152",
            "type": "image/png"
        },
        {
            "src": "/images/icon-192.png",
            "sizes": "192x192",
            "type": "image/png",
            "purpose": "any"
        },
        {
            "src": "/images/icon-192-maskable.png",
            "sizes": "192x192",
            "type": "image/png",
            "purpose": "maskable"
        },
        {
            "src": "/images/icon-384.png",
            "sizes": "384x384",
            "type": "image/png"
        },
        {
            "src": "/images/icon-512.png",
            "sizes": "512x512",
            "type": "image/png",
            "purpose": "any"
        },
        {
            "src": "/images/icon-512-maskable.png",
            "sizes": "512x512",
            "type": "image/png",
            "purpose": "maskable"
        }
    ],
    
    "screenshots": [
        {
            "src": "/images/screenshot-mobile-1.png",
            "sizes": "540x720",
            "type": "image/png",
            "form_factor": "narrow",
            "label": "Browse events"
        },
        {
            "src": "/images/screenshot-mobile-2.png",
            "sizes": "540x720",
            "type": "image/png",
            "form_factor": "narrow",
            "label": "Event details and RSVP"
        },
        {
            "src": "/images/screenshot-desktop-1.png",
            "sizes": "1920x1080",
            "type": "image/png",
            "form_factor": "wide",
            "label": "Desktop view"
        }
    ],
    
    "shortcuts": [
        {
            "name": "Create Event",
            "short_name": "New Event",
            "description": "Create a new event",
            "url": "/new?source=pwa_shortcut",
            "icons": [
                {
                    "src": "/images/shortcut-new-event.png",
                    "sizes": "96x96",
                    "type": "image/png"
                }
            ]
        },
        {
            "name": "My Events",
            "short_name": "My Events",
            "description": "View events you've created",
            "url": "/my-events?source=pwa_shortcut",
            "icons": [
                {
                    "src": "/images/shortcut-my-events.png",
                    "sizes": "96x96",
                    "type": "image/png"
                }
            ]
        }
    ],
    
    "share_target": {
        "action": "/new",
        "method": "GET",
        "enctype": "application/x-www-form-urlencoded",
        "params": {
            "title": "eventName",
            "text": "eventDescription",
            "url": "eventURL"
        }
    },
    
    "protocol_handlers": [
        {
            "protocol": "web+gathio",
            "url": "/event?id=%s"
        }
    ]
}
```

### iOS-Specific Meta Tags

Add to `/views/layouts/main.handlebars`:

```handlebars
<!-- PWA Support -->
<link rel="manifest" href="/manifest.json">

<!-- iOS-specific -->
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Gathio">
<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
<link rel="apple-touch-icon" sizes="152x152" href="/images/apple-touch-icon-152.png">
<link rel="apple-touch-icon" sizes="180x180" href="/images/apple-touch-icon-180.png">
<link rel="apple-touch-icon" sizes="167x167" href="/images/apple-touch-icon-167.png">

<!-- iOS Splash Screens -->
<link rel="apple-touch-startup-image" 
      media="(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)"
      href="/images/splash-iphone-14-pro-max.png">
<link rel="apple-touch-startup-image" 
      media="(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)"
      href="/images/splash-iphone-14-pro.png">
<link rel="apple-touch-startup-image" 
      media="(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)"
      href="/images/splash-iphone-13.png">
<link rel="apple-touch-startup-image" 
      media="(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3)"
      href="/images/splash-iphone-x.png">
<link rel="apple-touch-startup-image" 
      media="(device-width: 414px) and (device-height: 896px) and (-webkit-device-pixel-ratio: 2)"
      href="/images/splash-iphone-11.png">
<link rel="apple-touch-startup-image" 
      media="(device-width: 834px) and (device-height: 1112px) and (-webkit-device-pixel-ratio: 2)"
      href="/images/splash-ipad-pro-10.png">
<link rel="apple-touch-startup-image" 
      media="(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)"
      href="/images/splash-ipad-pro-12.png">

<!-- Theme color -->
<meta name="theme-color" content="#8b5cf6" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#6d28d9" media="(prefers-color-scheme: dark)">

<!-- Service worker script -->
<script src="/js/pwa.js" defer></script>
```

---

## Offline Strategy

### Offline Fallback Page

**File**: `/views/offline.handlebars`

```handlebars
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Offline - Gathio</title>
    <link rel="stylesheet" href="/css/style.css">
    <style>
        .offline-container {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            padding: 2rem;
            text-align: center;
        }
        .offline-icon {
            font-size: 4rem;
            color: var(--color-grey-70);
            margin-bottom: 2rem;
        }
    </style>
</head>
<body>
    <div class="offline-container">
        <div class="offline-icon">📡</div>
        <h1>You're offline</h1>
        <p class="lead">
            It looks like you're not connected to the internet.
        </p>
        <p>
            Don't worry! Your cached events are still available.
            New features will be available when you reconnect.
        </p>
        <button onclick="window.location.reload()" class="btn btn-primary mt-3">
            Try Again
        </button>
        <a href="/" class="btn btn-secondary mt-2">
            View Cached Events
        </a>
    </div>
</body>
</html>
```

### Offline Event Viewing

Update event pages to work offline:

```javascript
// In event rendering logic
async function loadEvent(eventId) {
    try {
        const response = await fetch(`/${eventId}`);
        if (!response.ok) throw new Error('Network error');
        
        const data = await response.json();
        displayEvent(data);
        
        // Cache for offline
        cacheEvent(data);
    } catch (error) {
        // Try to load from cache
        const cachedEvent = await getCachedEvent(eventId);
        if (cachedEvent) {
            displayEvent(cachedEvent, { offline: true });
            showOfflineNotice();
        } else {
            showErrorMessage('Event not available offline');
        }
    }
}

function showOfflineNotice() {
    const notice = document.createElement('div');
    notice.className = 'alert alert-info offline-notice';
    notice.innerHTML = `
        <i class="fas fa-wifi-slash"></i>
        You're viewing a cached version of this event.
        Some features may not be available offline.
    `;
    document.querySelector('.container').prepend(notice);
}
```

---

## Push Notifications

### Server-Side Implementation

**File**: `src/lib/push.ts` (NEW)

```typescript
import webpush from 'web-push';
import { getConfig } from './config.js';
import mongoose from 'mongoose';

const config = getConfig();

// VAPID keys configuration
const vapidKeys = {
    publicKey: config.pwa?.vapid_public_key || '',
    privateKey: config.pwa?.vapid_private_key || ''
};

webpush.setVapidDetails(
    `mailto:${config.general.email}`,
    vapidKeys.publicKey,
    vapidKeys.privateKey
);

// Push Subscription Schema
const PushSubscriptionSchema = new mongoose.Schema({
    endpoint: { type: String, required: true, unique: true },
    keys: {
        p256dh: { type: String, required: true },
        auth: { type: String, required: true }
    },
    userId: String,  // Optional: if user accounts added later
    events: [String],  // Event IDs user is subscribed to
    createdAt: { type: Date, default: Date.now },
    lastUsed: Date
});

const PushSubscription = mongoose.model('PushSubscription', PushSubscriptionSchema);

export interface NotificationPayload {
    title: string;
    body: string;
    icon?: string;
    badge?: string;
    tag?: string;
    url?: string;
    eventId?: string;
    actions?: Array<{
        action: string;
        title: string;
        icon?: string;
    }>;
    requireInteraction?: boolean;
}

export async function sendPushNotification(
    subscription: any,
    payload: NotificationPayload
): Promise<void> {
    try {
        await webpush.sendNotification(
            subscription,
            JSON.stringify(payload)
        );
        
        // Update last used
        await PushSubscription.updateOne(
            { endpoint: subscription.endpoint },
            { lastUsed: new Date() }
        );
    } catch (error: any) {
        // Handle subscription errors
        if (error.statusCode === 410) {
            // Subscription expired, remove it
            await PushSubscription.deleteOne({ 
                endpoint: subscription.endpoint 
            });
        }
        throw error;
    }
}

export async function sendEventReminder(
    eventId: string,
    message: string
): Promise<void> {
    // Get all subscriptions for this event
    const subscriptions = await PushSubscription.find({
        events: eventId
    });
    
    const event = await Event.findOne({ id: eventId });
    if (!event) return;
    
    const payload: NotificationPayload = {
        title: `Reminder: ${event.name}`,
        body: message,
        icon: event.image ? 
            `https://${config.general.domain}/events/${event.image}` : 
            '/images/icon-192.png',
        badge: '/images/badge-72.png',
        tag: `reminder-${eventId}`,
        url: `/${eventId}`,
        eventId: eventId,
        actions: [
            {
                action: 'view',
                title: 'View Event'
            },
            {
                action: 'dismiss',
                title: 'Dismiss'
            }
        ],
        requireInteraction: false
    };
    
    // Send to all subscriptions
    const results = await Promise.allSettled(
        subscriptions.map(sub => sendPushNotification(sub, payload))
    );
    
    const succeeded = results.filter(r => r.status === 'fulfilled').length;
    const failed = results.filter(r => r.status === 'rejected').length;
    
    console.log(`Sent push notifications: ${succeeded} succeeded, ${failed} failed`);
}

export async function subscribeUser(
    subscription: any,
    eventIds: string[] = []
): Promise<void> {
    await PushSubscription.findOneAndUpdate(
        { endpoint: subscription.endpoint },
        {
            endpoint: subscription.endpoint,
            keys: subscription.keys,
            events: eventIds,
            lastUsed: new Date()
        },
        { upsert: true, new: true }
    );
}

export async function unsubscribeUser(endpoint: string): Promise<void> {
    await PushSubscription.deleteOne({ endpoint });
}

export async function addEventToSubscription(
    endpoint: string,
    eventId: string
): Promise<void> {
    await PushSubscription.updateOne(
        { endpoint },
        { $addToSet: { events: eventId } }
    );
}

export async function removeEventFromSubscription(
    endpoint: string,
    eventId: string
): Promise<void> {
    await PushSubscription.updateOne(
        { endpoint },
        { $pull: { events: eventId } }
    );
}
```

### Push Notification Routes

**File**: `src/routes/push.ts` (NEW)

```typescript
import { Router, Request, Response } from 'express';
import { 
    subscribeUser, 
    unsubscribeUser,
    addEventToSubscription,
    removeEventFromSubscription
} from '../lib/push.js';
import { getConfigMiddleware } from '../lib/middleware.js';

const router = Router();
router.use(getConfigMiddleware);

// Subscribe to push notifications
router.post('/api/push/subscribe', async (req: Request, res: Response) => {
    try {
        const subscription = req.body;
        const eventIds = req.body.eventIds || [];
        
        await subscribeUser(subscription, eventIds);
        
        res.json({ success: true });
    } catch (error) {
        console.error('Push subscription error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to subscribe' 
        });
    }
});

// Unsubscribe from push notifications
router.post('/api/push/unsubscribe', async (req: Request, res: Response) => {
    try {
        const { endpoint } = req.body;
        
        await unsubscribeUser(endpoint);
        
        res.json({ success: true });
    } catch (error) {
        console.error('Push unsubscription error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to unsubscribe' 
        });
    }
});

// Subscribe to specific event notifications
router.post('/api/push/event/:eventId/subscribe', 
    async (req: Request, res: Response) => {
        try {
            const { eventId } = req.params;
            const { endpoint } = req.body;
            
            await addEventToSubscription(endpoint, eventId);
            
            res.json({ success: true });
        } catch (error) {
            console.error('Event push subscription error:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to subscribe to event' 
            });
        }
    }
);

// Unsubscribe from specific event notifications
router.post('/api/push/event/:eventId/unsubscribe', 
    async (req: Request, res: Response) => {
        try {
            const { eventId } = req.params;
            const { endpoint } = req.body;
            
            await removeEventFromSubscription(endpoint, eventId);
            
            res.json({ success: true });
        } catch (error) {
            console.error('Event push unsubscription error:', error);
            res.status(500).json({ 
                success: false, 
                error: 'Failed to unsubscribe from event' 
            });
        }
    }
);

export default router;
```

### Generate VAPID Keys

**Script**: `scripts/generate-vapid-keys.js`

```javascript
const webpush = require('web-push');

const vapidKeys = webpush.generateVAPIDKeys();

console.log('VAPID Keys Generated:');
console.log('');
console.log('Public Key:');
console.log(vapidKeys.publicKey);
console.log('');
console.log('Private Key:');
console.log(vapidKeys.privateKey);
console.log('');
console.log('Add these to your config.toml file:');
console.log('');
console.log('[pwa]');
console.log(`vapid_public_key = "${vapidKeys.publicKey}"`);
console.log(`vapid_private_key = "${vapidKeys.privateKey}"`);
```

---

## Installation Experience

### Install Prompt UI

Add to event pages and homepage:

```handlebars
{{! views/partials/installPrompt.handlebars }}

<div id="pwa-install-prompt" class="pwa-install-prompt" style="display: none;">
    <div class="install-prompt-content">
        <button class="install-prompt-close" onclick="dismissInstallPrompt()">
            <i class="fas fa-times"></i>
        </button>
        
        <div class="install-prompt-icon">
            <img src="/images/icon-96.png" alt="Gathio Icon">
        </div>
        
        <div class="install-prompt-text">
            <h3>{{t "pwa.install.title"}}</h3>
            <p>{{t "pwa.install.description"}}</p>
            
            <div class="install-prompt-features">
                <div class="feature">
                    <i class="fas fa-bolt"></i>
                    <span>{{t "pwa.features.fast"}}</span>
                </div>
                <div class="feature">
                    <i class="fas fa-wifi-slash"></i>
                    <span>{{t "pwa.features.offline"}}</span>
                </div>
                <div class="feature">
                    <i class="fas fa-bell"></i>
                    <span>{{t "pwa.features.notifications"}}</span>
                </div>
            </div>
        </div>
        
        <div class="install-prompt-actions">
            <button id="pwa-install-btn" class="btn btn-primary">
                <i class="fas fa-download"></i>
                {{t "pwa.install.button"}}
            </button>
            <button class="btn btn-secondary" onclick="dismissInstallPrompt()">
                {{t "pwa.install.later"}}
            </button>
        </div>
    </div>
</div>

<script>
function dismissInstallPrompt() {
    document.getElementById('pwa-install-prompt').style.display = 'none';
    localStorage.setItem('pwa-install-dismissed', Date.now());
}

function showInstallButton() {
    // Check if already dismissed recently (within 7 days)
    const dismissed = localStorage.getItem('pwa-install-dismissed');
    if (dismissed && (Date.now() - parseInt(dismissed)) < 7 * 24 * 60 * 60 * 1000) {
        return;
    }
    
    document.getElementById('pwa-install-prompt').style.display = 'block';
}
</script>

<style>
.pwa-install-prompt {
    position: fixed;
    bottom: 1rem;
    left: 1rem;
    right: 1rem;
    background: white;
    border-radius: 12px;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
    z-index: 1000;
    padding: 1.5rem;
    max-width: 400px;
    margin: 0 auto;
}

.install-prompt-close {
    position: absolute;
    top: 0.5rem;
    right: 0.5rem;
    background: none;
    border: none;
    font-size: 1.5rem;
    color: var(--color-grey-60);
    cursor: pointer;
}

.install-prompt-icon {
    text-align: center;
    margin-bottom: 1rem;
}

.install-prompt-icon img {
    width: 64px;
    height: 64px;
}

.install-prompt-text h3 {
    margin-bottom: 0.5rem;
}

.install-prompt-features {
    display: flex;
    gap: 1rem;
    margin: 1rem 0;
}

.install-prompt-features .feature {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    color: var(--color-grey-60);
}

.install-prompt-actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 1rem;
}

.install-prompt-actions .btn {
    flex: 1;
}

@media (min-width: 768px) {
    .pwa-install-prompt {
        left: auto;
        right: 1rem;
        max-width: 350px;
    }
}
</style>
```

---

## Implementation Plan

### Phase 1: Basic PWA Setup (Week 1)

- [ ] Create enhanced web app manifest
- [ ] Generate all required icon sizes
- [ ] Create iOS splash screens
- [ ] Update HTML meta tags
- [ ] Basic service worker skeleton
- [ ] Test installability on Chrome/Edge

### Phase 2: Service Worker Caching (Week 2)

- [ ] Implement cache-first strategy for static assets
- [ ] Implement network-first for event data
- [ ] Create offline fallback page
- [ ] Add update notification system
- [ ] Test offline functionality
- [ ] Optimize cache size and expiration

### Phase 3: Push Notifications Backend (Week 3)

- [ ] Generate VAPID keys
- [ ] Install web-push library
- [ ] Create push notification schema
- [ ] Implement subscription management
- [ ] Create push notification routes
- [ ] Integrate with reminder system

### Phase 4: Push Notifications Frontend (Week 4)

- [ ] Add notification permission request
- [ ] Create subscription UI
- [ ] Handle push events in service worker
- [ ] Implement notification click handling
- [ ] Test on Android Chrome
- [ ] Handle iOS limitations

### Phase 5: Install Experience (Week 5)

- [ ] Create install prompt UI
- [ ] Implement beforeinstallprompt handling
- [ ] Add app shortcuts
- [ ] Test install flow on multiple devices
- [ ] Create onboarding for installed app
- [ ] Track installation analytics

### Phase 6: Background Sync (Week 6)

- [ ] Implement IndexedDB queue
- [ ] Add background sync registration
- [ ] Handle sync events in service worker
- [ ] Create offline RSVP queueing
- [ ] Test sync reliability
- [ ] Handle sync conflicts

### Phase 7: Testing & Optimization (Week 7-8)

- [ ] Lighthouse PWA audit (score >90)
- [ ] Cross-browser testing
- [ ] iOS Safari testing
- [ ] Performance optimization
- [ ] Cache strategy refinement
- [ ] Documentation

### Phase 8: Deployment (Week 8)

- [ ] Deploy service worker
- [ ] Monitor error rates
- [ ] Track install rates
- [ ] Gather user feedback
- [ ] Iterate based on metrics

---

## Testing Strategy

### Lighthouse PWA Audit

Target scores:
- **PWA**: 100/100
- **Performance**: >90/100
- **Accessibility**: >95/100
- **Best Practices**: >95/100
- **SEO**: >90/100

### Manual Testing Checklist

**Install Testing:**
- [ ] Chrome Desktop - Install banner shows
- [ ] Chrome Android - Install banner shows
- [ ] Edge Desktop - Install works
- [ ] Safari iOS - Add to Home Screen works
- [ ] Firefox - Basic PWA functionality

**Offline Testing:**
- [ ] View cached events offline
- [ ] Offline fallback page displays
- [ ] RSVP queues when offline
- [ ] Sync works when back online
- [ ] Appropriate offline notices

**Push Notification Testing:**
- [ ] Permission request shows
- [ ] Subscription succeeds
- [ ] Notifications display correctly
- [ ] Notification clicks open correct page
- [ ] Unsubscribe works
- [ ] Badge and icon display

**Update Testing:**
- [ ] New service worker activates
- [ ] Update banner displays
- [ ] Reload updates app
- [ ] No data loss on update

### Automated Testing

```javascript
// Cypress test for PWA
describe('PWA Functionality', () => {
    it('should register service worker', () => {
        cy.visit('/');
        cy.window().then((win) => {
            expect(win.navigator.serviceWorker.controller).to.exist;
        });
    });
    
    it('should cache event pages', () => {
        cy.visit('/test-event-123');
        
        // Check that event is cached
        cy.window().then(async (win) => {
            const cache = await win.caches.open('gathio-data-v1.8.0');
            const response = await cache.match('/test-event-123');
            expect(response).to.exist;
        });
    });
    
    it('should show install prompt', () => {
        cy.visit('/');
        
        // Trigger install prompt (in testing environment)
        cy.window().then((win) => {
            win.dispatchEvent(new Event('beforeinstallprompt'));
        });
        
        cy.get('#pwa-install-btn').should('be.visible');
    });
});
```

---

## Browser Compatibility

### Support Matrix

| Feature | Chrome | Safari | Firefox | Edge | Opera |
|---------|--------|--------|---------|------|-------|
| Service Worker | ✅ 40+ | ✅ 11.1+ | ✅ 44+ | ✅ 17+ | ✅ 27+ |
| Web Manifest | ✅ 39+ | ✅ 15+ | ✅ 93+ | ✅ 79+ | ✅ 26+ |
| Push API | ✅ 50+ | ❌ No | ✅ 44+ | ✅ 79+ | ✅ 37+ |
| Background Sync | ✅ 49+ | ❌ No | ❌ No | ✅ 79+ | ✅ 36+ |
| Install Prompt | ✅ 68+ | ❌ No | ❌ No | ✅ 79+ | ✅ 55+ |
| Offline | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |

### Graceful Degradation

```javascript
// Feature detection and fallbacks
if ('serviceWorker' in navigator) {
    // Full PWA support
    registerServiceWorker();
} else {
    // Fallback to standard web app
    console.log('PWA features not supported');
}

if ('Notification' in window && 'PushManager' in window) {
    // Push notifications available
    initPushNotifications();
} else {
    // Hide notification controls
    document.getElementById('push-notification-btn').style.display = 'none';
}

if ('sync' in registration) {
    // Background sync available
    enableOfflineRSVP();
} else {
    // Disable offline RSVP
    showOnlineOnlyNotice();
}
```

---

## Security Considerations

### Service Worker Security

1. **HTTPS Required**: Service workers only work over HTTPS
2. **Scope Restrictions**: Limit service worker scope to prevent unauthorized access
3. **Cache Poisoning**: Validate cached responses before serving
4. **XSS Prevention**: Sanitize all cached content

### Push Notification Security

1. **VAPID Authentication**: Use VAPID keys to verify push origin
2. **Subscription Validation**: Verify subscription endpoints before storing
3. **Rate Limiting**: Limit push notification frequency
4. **User Consent**: Explicit opt-in required for notifications
5. **Endpoint Protection**: Don't expose subscription endpoints publicly

### Data Privacy

1. **Local Storage**: Only cache necessary data
2. **IndexedDB Encryption**: Consider encrypting sensitive cached data
3. **Cache Expiration**: Auto-delete old cached data
4. **User Control**: Allow users to clear cache manually

---

## Deployment Strategy

### Rollout Plan

1. **Beta Testing** (Week 1-2)
   - Deploy to staging environment
   - Test with small user group
   - Monitor error rates
   - Collect feedback

2. **Gradual Rollout** (Week 3-4)
   - Enable for 25% of users
   - Monitor performance metrics
   - Increase to 50% if stable
   - Full rollout if metrics good

3. **Monitoring** (Ongoing)
   - Service worker errors
   - Cache hit rates
   - Install rates
   - Push notification delivery
   - User engagement

### Configuration

Add to `config.toml`:

```toml
[pwa]
enabled = true
vapid_public_key = "YOUR_PUBLIC_KEY"
vapid_private_key = "YOUR_PRIVATE_KEY"
cache_version = "v1.8.0"
max_cache_age_days = 7
push_notifications_enabled = true
background_sync_enabled = true
```

---

## Success Metrics

### Quantitative Metrics

1. **Installation**
   - Install rate: >15% of mobile visitors within 3 months
   - Reinstall rate: <5%
   - Install completion rate: >60%

2. **Engagement**
   - Returning users (installed): >40% increase
   - Session duration (installed): >30% increase
   - Bounce rate (installed): <20% decrease

3. **Performance**
   - Lighthouse PWA score: 100/100
   - Time to Interactive: <3s on 3G
   - First Contentful Paint: <1.5s
   - Cache hit rate: >70%

4. **Push Notifications**
   - Opt-in rate: >30% of installed users
   - Click-through rate: >20%
   - Unsubscribe rate: <5%
   - Delivery success rate: >95%

5. **Offline Usage**
   - Offline page views: Track usage
   - Background sync success: >90%
   - Offline session duration: Track engagement

### Qualitative Metrics

1. **User Feedback**
   - Survey installed users on experience
   - Monitor support tickets
   - Track app store-like reviews

2. **Technical Health**
   - Service worker error rate: <0.1%
   - Cache storage issues: <1%
   - Push notification failures: <5%

---

## Appendix

### Translation Strings

```json
{
  "pwa.install.title": "Install Gathio",
  "pwa.install.description": "Get the full app experience with offline access and notifications",
  "pwa.install.button": "Install App",
  "pwa.install.later": "Maybe Later",
  "pwa.features.fast": "Lightning fast",
  "pwa.features.offline": "Works offline",
  "pwa.features.notifications": "Push notifications",
  "pwa.update.available": "A new version is available",
  "pwa.update.button": "Update Now",
  "pwa.offline.title": "You're offline",
  "pwa.offline.description": "Some features may not be available",
  "pwa.push.enable": "Enable Notifications",
  "pwa.push.disable": "Disable Notifications",
  "pwa.push.permission": "Allow notifications to get event reminders"
}
```

### Icon Generation Script

```bash
#!/bin/bash
# generate-pwa-icons.sh

SOURCE_IMAGE="source-icon.png"  # 1024x1024 source

# Standard icons
convert $SOURCE_IMAGE -resize 72x72 public/images/icon-72.png
convert $SOURCE_IMAGE -resize 96x96 public/images/icon-96.png
convert $SOURCE_IMAGE -resize 128x128 public/images/icon-128.png
convert $SOURCE_IMAGE -resize 144x144 public/images/icon-144.png
convert $SOURCE_IMAGE -resize 152x152 public/images/icon-152.png
convert $SOURCE_IMAGE -resize 192x192 public/images/icon-192.png
convert $SOURCE_IMAGE -resize 384x384 public/images/icon-384.png
convert $SOURCE_IMAGE -resize 512x512 public/images/icon-512.png

# Maskable icons (with safe zone)
convert $SOURCE_IMAGE -resize 192x192 -background transparent \
  -gravity center -extent 230x230 public/images/icon-192-maskable.png
convert $SOURCE_IMAGE -resize 512x512 -background transparent \
  -gravity center -extent 614x614 public/images/icon-512-maskable.png

# Apple touch icons
convert $SOURCE_IMAGE -resize 152x152 public/images/apple-touch-icon-152.png
convert $SOURCE_IMAGE -resize 167x167 public/images/apple-touch-icon-167.png
convert $SOURCE_IMAGE -resize 180x180 public/images/apple-touch-icon-180.png
convert $SOURCE_IMAGE -resize 180x180 public/images/apple-touch-icon.png

# Badge
convert $SOURCE_IMAGE -resize 72x72 -colors 2 -monochrome \
  public/images/badge-72.png

echo "PWA icons generated successfully!"
```

---

**End of Document**
