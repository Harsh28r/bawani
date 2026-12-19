import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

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
    await Notifications.setNotificationChannelAsync("orders", {
      name: "New orders",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 220, 140, 220],
      lightColor: "#7a1f3f",
      sound: "default",
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status !== "granted") {
    await Notifications.requestPermissionsAsync();
  }
}

export async function showOrderNotice(title: string, body: string) {
  const current = await Notifications.getPermissionsAsync();
  if (current.status !== "granted") return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: "default",
      color: "#7a1f3f",
    },
    trigger: null,
  });
}
