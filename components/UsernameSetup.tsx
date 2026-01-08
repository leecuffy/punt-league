import { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { supabase } from '@/lib/supabase';
import { Check, X, AlertCircle } from 'lucide-react-native';
import { colors } from '@/lib/theme';

interface UsernameSetupProps {
  compact?: boolean;
}

export default function UsernameSetup({ compact = false }: UsernameSetupProps) {
  const [username, setUsername] = useState('');
  const [currentUsername, setCurrentUsername] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [checking, setChecking] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    loadCurrentUsername();
  }, []);

  useEffect(() => {
    if (username && username !== currentUsername) {
      const timer = setTimeout(() => {
        checkUsernameAvailability(username);
      }, 500);
      return () => clearTimeout(timer);
    } else {
      setAvailable(null);
    }
  }, [username, currentUsername]);

  async function loadCurrentUsername() {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('user_profiles')
        .select('username')
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (data?.username) {
        setCurrentUsername(data.username);
        setUsername(data.username);
      }
    } catch (err) {
      console.error('Error loading username:', err);
    } finally {
      setLoading(false);
    }
  }

  async function checkUsernameAvailability(usernameToCheck: string) {
    if (!usernameToCheck || usernameToCheck.length < 3) {
      setAvailable(null);
      return;
    }

    setChecking(true);
    try {
      const { data, error } = await supabase
        .from('user_profiles')
        .select('id')
        .eq('username', usernameToCheck)
        .maybeSingle();

      if (error) throw error;

      setAvailable(!data);
    } catch (err) {
      console.error('Error checking username:', err);
      setAvailable(null);
    } finally {
      setChecking(false);
    }
  }

  function validateUsername(value: string): string | null {
    if (value.length < 3) return 'Username must be at least 3 characters';
    if (value.length > 20) return 'Username must be 20 characters or less';
    if (!/^[a-zA-Z0-9_]+$/.test(value))
      return 'Username can only contain letters, numbers, and underscores';
    return null;
  }

  async function handleSaveUsername() {
    setError('');
    setSuccess('');

    const validationError = validateUsername(username);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (available === false) {
      setError('This username is already taken');
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { error: updateError } = await supabase
        .from('user_profiles')
        .upsert({
          id: user.id,
          username: username,
        });

      if (updateError) {
        if (updateError.code === '23505') {
          throw new Error('This username is already taken');
        }
        throw updateError;
      }

      setCurrentUsername(username);
      setSuccess('Username saved successfully!');
    } catch (err: any) {
      console.error('Error saving username:', err);
      setError(err.message || 'Failed to save username');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={compact ? styles.compactContainer : styles.container}>
        <ActivityIndicator size={compact ? 'small' : 'large'} color={compact ? colors.primary : '#007AFF'} />
      </View>
    );
  }

  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <View style={styles.compactInputRow}>
          <TextInput
            style={styles.compactInput}
            value={username}
            onChangeText={(text) => {
              setUsername(text.toLowerCase());
              setError('');
              setSuccess('');
            }}
            placeholder="Enter username"
            placeholderTextColor={colors.text.muted}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={20}
          />
          {checking && (
            <ActivityIndicator size="small" color={colors.primary} style={styles.compactIndicator} />
          )}
          {!checking && username && username !== currentUsername && available === true && (
            <Check size={18} color={colors.success} style={styles.compactIndicator} />
          )}
          {!checking && username && username !== currentUsername && available === false && (
            <X size={18} color={colors.error} style={styles.compactIndicator} />
          )}
        </View>

        {error ? (
          <Text style={styles.compactError}>{error}</Text>
        ) : success ? (
          <Text style={styles.compactSuccess}>{success}</Text>
        ) : null}

        <TouchableOpacity
          style={[
            styles.compactSaveButton,
            (saving || !username || username === currentUsername || available === false) &&
              styles.compactSaveButtonDisabled,
          ]}
          onPress={handleSaveUsername}
          disabled={saving || !username || username === currentUsername || available === false}
        >
          {saving ? (
            <ActivityIndicator size="small" color={colors.black} />
          ) : (
            <Text style={styles.compactSaveButtonText}>
              {username === currentUsername ? 'Saved' : 'Save'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Username</Text>
        <Text style={styles.subtitle}>
          Choose a unique username that others will see in chats
        </Text>
      </View>

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={username}
          onChangeText={(text) => {
            setUsername(text.toLowerCase());
            setError('');
            setSuccess('');
          }}
          placeholder="Enter username"
          placeholderTextColor="#8E8E93"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={20}
        />
        {checking && (
          <ActivityIndicator
            size="small"
            color="#007AFF"
            style={styles.checkingIndicator}
          />
        )}
        {!checking && username && username !== currentUsername && available === true && (
          <Check size={20} color="#34C759" style={styles.availableIcon} />
        )}
        {!checking && username && username !== currentUsername && available === false && (
          <X size={20} color="#FF3B30" style={styles.availableIcon} />
        )}
      </View>

      {username && username !== currentUsername && available === true && (
        <View style={styles.availableMessage}>
          <Check size={16} color="#34C759" />
          <Text style={styles.availableText}>Username is available</Text>
        </View>
      )}

      {username && username !== currentUsername && available === false && (
        <View style={styles.unavailableMessage}>
          <X size={16} color="#FF3B30" />
          <Text style={styles.unavailableText}>Username is already taken</Text>
        </View>
      )}

      {error ? (
        <View style={styles.errorContainer}>
          <AlertCircle size={16} color="#FF3B30" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {success ? (
        <View style={styles.successContainer}>
          <Check size={16} color="#34C759" />
          <Text style={styles.successText}>{success}</Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={[
          styles.saveButton,
          (saving ||
            !username ||
            username === currentUsername ||
            available === false) &&
            styles.saveButtonDisabled,
        ]}
        onPress={handleSaveUsername}
        disabled={
          saving ||
          !username ||
          username === currentUsername ||
          available === false
        }
      >
        {saving ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Text style={styles.saveButtonText}>Save Username</Text>
        )}
      </TouchableOpacity>

      <View style={styles.rulesContainer}>
        <Text style={styles.rulesTitle}>Username Rules:</Text>
        <Text style={styles.ruleText}>• 3-20 characters long</Text>
        <Text style={styles.ruleText}>• Letters, numbers, and underscores only</Text>
        <Text style={styles.ruleText}>• Must be unique</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
  },
  compactContainer: {
    gap: 8,
  },
  compactInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.darkBg,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border.dark,
    paddingHorizontal: 12,
  },
  compactInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text.primary,
  },
  compactIndicator: {
    marginLeft: 8,
  },
  compactError: {
    fontSize: 12,
    color: colors.error,
  },
  compactSuccess: {
    fontSize: 12,
    color: colors.success,
  },
  compactSaveButton: {
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  compactSaveButtonDisabled: {
    backgroundColor: colors.gray[700],
  },
  compactSaveButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.black,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#8E8E93',
    lineHeight: 20,
  },
  inputContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#000',
  },
  checkingIndicator: {
    position: 'absolute',
    right: 16,
    top: '50%',
    transform: [{ translateY: -10 }],
  },
  availableIcon: {
    position: 'absolute',
    right: 16,
    top: '50%',
    transform: [{ translateY: -10 }],
  },
  availableMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  availableText: {
    fontSize: 14,
    color: '#34C759',
  },
  unavailableMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  unavailableText: {
    fontSize: 14,
    color: '#FF3B30',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFEBEE',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 14,
    color: '#FF3B30',
    flex: 1,
  },
  successContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  successText: {
    fontSize: 14,
    color: '#34C759',
    flex: 1,
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },
  saveButtonDisabled: {
    backgroundColor: '#C7C7CC',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  rulesContainer: {
    backgroundColor: '#F2F2F7',
    padding: 16,
    borderRadius: 12,
  },
  rulesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  ruleText: {
    fontSize: 13,
    color: '#8E8E93',
    marginBottom: 4,
  },
});
