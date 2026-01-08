import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotifications() {
  if (!Device.isDevice) {
    console.log('Push notifications only work on physical devices');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('Failed to get push token for push notification');
    return null;
  }

  try {
    const token = await Notifications.getExpoPushTokenAsync({
      projectId: 'your-expo-project-id',
    });

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    return token.data;
  } catch (error) {
    console.error('Error getting push token:', error);
    return null;
  }
}

export async function savePushToken(userId: string, token: string) {
  try {
    await supabase.from('user_profiles_extended').upsert({
      user_id: userId,
      push_token: token,
      updated_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Error saving push token:', error);
  }
}

export async function sendLegSettlementNotification(
  userId: string,
  legNumber: number,
  totalLegs: number,
  legStatus: 'won' | 'lost',
  eventName: string,
  accumulatorId: string
) {
  const title = legStatus === 'won' ? '✅ Leg Won!' : '❌ Leg Lost';
  const body = `Leg ${legNumber}/${totalLegs}: ${eventName} has ${legStatus}`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      priority: Notifications.AndroidNotificationPriority.HIGH,
      data: {
        type: 'leg_settlement',
        accumulator_id: accumulatorId,
        status: legStatus,
      },
    },
    trigger: null,
  });
}

export async function sendAccumulatorSettlementNotification(
  userId: string,
  status: 'won' | 'lost',
  totalLegs: number,
  winnings?: number
) {
  const title = status === 'won' ? '🎉 Accumulator Won!' : '💔 Accumulator Lost';
  const body =
    status === 'won'
      ? `Your ${totalLegs}-leg accumulator won ${winnings} tokens!`
      : `Your ${totalLegs}-leg accumulator did not win this time`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: true,
      priority: Notifications.AndroidNotificationPriority.MAX,
      data: {
        type: 'accumulator_settlement',
        status,
        winnings,
      },
    },
    trigger: null,
  });
}

export async function sendChatMessageNotification(
  userId: string,
  senderName: string,
  message: string,
  chatRoomId: string,
  leagueName?: string
) {
  const chatName = leagueName || 'Global Chat';
  const title = `💬 ${senderName} in ${chatName}`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body: message,
      sound: true,
      data: {
        type: 'chat_message',
        chat_room_id: chatRoomId,
        sender: senderName,
      },
    },
    trigger: null,
  });
}

export function setupNotificationListener(
  onNotificationReceived: (notification: Notifications.Notification) => void,
  onNotificationResponse: (response: Notifications.NotificationResponse) => void
) {
  const notificationListener = Notifications.addNotificationReceivedListener(
    onNotificationReceived
  );

  const responseListener = Notifications.addNotificationResponseReceivedListener(
    onNotificationResponse
  );

  return () => {
    notificationListener.remove();
    responseListener.remove();
  };
}
