import { useState, useEffect, useCallback, useRef } from 'react';
import { pushAPI } from '../api/push';
import useAuthStore from '../store/authStore';

/**
 * Hook for managing push notification subscriptions.
 *
 * - Registers the service worker for push
 * - Requests notification permission
 * - Subscribes to push with VAPID key from API
 * - Sends subscription to backend
 * - Handles incoming push notifications
 *
 * @returns {Object} push notification state and methods
 */
export default function usePushNotifications() {
  const [permission, setPermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default'
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [loading, setLoading] = useState(false);
  const subscriptionRef = useRef(null);

  useEffect(() => {
    const supported =
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setIsSupported(supported);

    if (supported) {
      checkExistingSubscription();
    }
  }, []);

  const checkExistingSubscription = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        subscriptionRef.current = subscription;
        setIsSubscribed(true);
      }
    } catch {
      // Service worker not ready yet
    }
  };

  const requestPermission = useCallback(async () => {
    if (!isSupported) return false;

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      return result === 'granted';
    } catch {
      return false;
    }
  }, [isSupported]);

  const subscribe = useCallback(async () => {
    if (!isSupported || !useAuthStore.getState().accessToken) return false;
    setLoading(true);

    try {
      // Request permission if not already granted
      let currentPermission = permission;
      if (currentPermission !== 'granted') {
        const granted = await requestPermission();
        if (!granted) {
          setLoading(false);
          return false;
        }
        currentPermission = 'granted';
      }

      // Get VAPID public key from backend
      const { data } = await pushAPI.getVapidKey();
      const vapidKey = data.public_key || data.vapid_key || data.key;

      if (!vapidKey) {
        console.error('No VAPID key received from server');
        setLoading(false);
        return false;
      }

      // Register service worker and create subscription
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      // Send subscription to backend
      const subscriptionData = subscription.toJSON();
      await pushAPI.subscribe({
        endpoint: subscriptionData.endpoint,
        keys: {
          p256dh: subscriptionData.keys.p256dh,
          auth: subscriptionData.keys.auth,
        },
      });

      subscriptionRef.current = subscription;
      setIsSubscribed(true);
      setLoading(false);
      return true;
    } catch (error) {
      console.error('Failed to subscribe to push notifications:', error);
      setLoading(false);
      return false;
    }
  }, [isSupported, permission, requestPermission]);

  const unsubscribe = useCallback(async () => {
    if (!subscriptionRef.current) return true;

    try {
      await subscriptionRef.current.unsubscribe();
      await pushAPI.unsubscribe(subscriptionRef.current.endpoint);
      subscriptionRef.current = null;
      setIsSubscribed(false);
      return true;
    } catch (error) {
      console.error('Failed to unsubscribe from push notifications:', error);
      return false;
    }
  }, []);

  const sendTestNotification = useCallback(async () => {
    try {
      await pushAPI.sendTest();
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    permission,
    isSubscribed,
    isSupported,
    loading,
    subscribe,
    unsubscribe,
    requestPermission,
    sendTestNotification,
  };
}

/**
 * Convert a base64-encoded VAPID key to a Uint8Array.
 */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
