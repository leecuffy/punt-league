import { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
} from 'react-native';
import { Reply, Smile, Flag } from 'lucide-react-native';

interface MessageContextMenuProps {
  visible: boolean;
  isOwnMessage: boolean;
  onReply: () => void;
  onReact: () => void;
  onReport: () => void;
  onClose: () => void;
}

const WINDOW_HEIGHT = Dimensions.get('window').height;

export default function MessageContextMenu({
  visible,
  isOwnMessage,
  onReply,
  onReact,
  onReport,
  onClose,
}: MessageContextMenuProps) {
  const slideAnim = useRef(new Animated.Value(WINDOW_HEIGHT)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 50,
          friction: 8,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: WINDOW_HEIGHT,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  function handleAction(action: () => void) {
    action();
    onClose();
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <Animated.View
          style={[
            styles.overlayBackground,
            { opacity: opacityAnim },
          ]}
        />
      </TouchableOpacity>

      <Animated.View
        style={[
          styles.menu,
          {
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <View style={styles.handle} />

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => handleAction(onReply)}
        >
          <Reply size={22} color="#007AFF" />
          <Text style={styles.menuItemText}>Reply</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => handleAction(onReact)}
        >
          <Smile size={22} color="#007AFF" />
          <Text style={styles.menuItemText}>Add Reaction</Text>
        </TouchableOpacity>

        {!isOwnMessage && (
          <>
            <View style={styles.divider} />
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => handleAction(onReport)}
            >
              <Flag size={22} color="#FF3B30" />
              <Text style={[styles.menuItemText, styles.menuItemDanger]}>
                Report Message
              </Text>
            </TouchableOpacity>
          </>
        )}

        <View style={styles.cancelSection}>
          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  overlayBackground: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  menu: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 34,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  handle: {
    width: 36,
    height: 5,
    backgroundColor: '#E5E5EA',
    borderRadius: 3,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 20,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  menuItemText: {
    fontSize: 17,
    fontWeight: '500',
    color: '#007AFF',
  },
  menuItemDanger: {
    color: '#FF3B30',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E5EA',
    marginHorizontal: 20,
  },
  cancelSection: {
    marginTop: 8,
    paddingHorizontal: 20,
  },
  cancelButton: {
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
  },
  cancelButtonText: {
    fontSize: 17,
    fontWeight: '600',
    color: '#8E8E93',
  },
});
