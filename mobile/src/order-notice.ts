import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

const CHANNEL = "orders";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function readyOrderNotices() {
  if (Platform.OS === "android") {
    try {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: "New orders",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 220, 140, 220],
        lightColor: "#7a1f3f",
        sound: "default",
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    } catch {
      /* channel setup can fail in Expo Go; permission is still requested below */
    }
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status === "granted") return true;
  if (current.status === "denied" && current.canAskAgain === false) return false;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.status === "granted";
}

export async function deskPushToken() {
  const allowed = await readyOrderNotices();
  if (!allowed) return null;
  try {
    const token = await Notifications.getDevicePushTokenAsync();
    return typeof token.data === "string" ? token.data : null;
  } catch {
    return null;
  }
}

export async function showOrderNotice(title: string, body: string) {
  const allowed = await readyOrderNotices();
  if (!allowed) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      color: "#7a1f3f",
      priority: Notifications.AndroidNotificationPriority.MAX,
    },
    trigger: Platform.OS === "android" ? { channelId: CHANNEL } : null,
  });
}
