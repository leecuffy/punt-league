import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  ScrollView,
  Modal,
  Image,
} from 'react-native';
import { Plus, Edit, Trash2, X } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface RewardAd {
  id: string;
  title: string;
  description: string;
  image_url: string;
  click_url: string;
  ad_type: string;
  duration_seconds: number;
  token_reward: number;
  is_active: boolean;
  daily_view_limit: number;
  priority: number;
}

export default function RewardAdsManagement() {
  const [ads, setAds] = useState<RewardAd[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAd, setEditingAd] = useState<RewardAd | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    image_url: '',
    click_url: '',
    ad_type: 'video',
    duration_seconds: 30,
    token_reward: 50,
    is_active: true,
    daily_view_limit: 10,
    priority: 5,
  });

  useEffect(() => {
    loadAds();
  }, []);

  async function loadAds() {
    try {
      const { data, error } = await supabase
        .from('reward_ads')
        .select('*')
        .order('priority', { ascending: false });

      if (error) throw error;
      setAds(data || []);
    } catch (error) {
      console.error('Error loading ads:', error);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setEditingAd(null);
    setFormData({
      title: '',
      description: '',
      image_url: '',
      click_url: '',
      ad_type: 'video',
      duration_seconds: 30,
      token_reward: 50,
      is_active: true,
      daily_view_limit: 10,
      priority: 5,
    });
    setShowModal(true);
  }

  function openEditModal(ad: RewardAd) {
    setEditingAd(ad);
    setFormData({
      title: ad.title,
      description: ad.description,
      image_url: ad.image_url,
      click_url: ad.click_url,
      ad_type: ad.ad_type,
      duration_seconds: ad.duration_seconds,
      token_reward: ad.token_reward,
      is_active: ad.is_active,
      daily_view_limit: ad.daily_view_limit,
      priority: ad.priority,
    });
    setShowModal(true);
  }

  async function saveAd() {
    try {
      const adData = {
        title: formData.title,
        description: formData.description,
        image_url: formData.image_url,
        click_url: formData.click_url,
        ad_type: formData.ad_type,
        duration_seconds: formData.duration_seconds,
        token_reward: formData.token_reward,
        is_active: formData.is_active,
        daily_view_limit: formData.daily_view_limit,
        priority: formData.priority,
      };

      if (editingAd) {
        await supabase
          .from('reward_ads')
          .update(adData)
          .eq('id', editingAd.id);
      } else {
        await supabase.from('reward_ads').insert(adData);
      }

      setShowModal(false);
      loadAds();
    } catch (error) {
      console.error('Error saving ad:', error);
    }
  }

  async function deleteAd(id: string) {
    try {
      await supabase.from('reward_ads').delete().eq('id', id);
      loadAds();
    } catch (error) {
      console.error('Error deleting ad:', error);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reward Ads</Text>
        <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
          <Plus size={20} color="#007AFF" />
          <Text style={styles.addButtonText}>Add Ad</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <Text style={styles.loadingText}>Loading...</Text>
      ) : (
        <ScrollView style={styles.adsList}>
          {ads.map((ad) => (
            <View key={ad.id} style={styles.adItem}>
              <Image source={{ uri: ad.image_url }} style={styles.adImage} />
              <View style={styles.adContent}>
                <Text style={styles.adTitle} numberOfLines={1}>
                  {ad.title}
                </Text>
                <View style={styles.adMeta}>
                  <Text style={styles.adMetaText}>
                    {ad.ad_type} • {ad.duration_seconds}s • +{ad.token_reward} tokens
                  </Text>
                  <Text style={styles.adMetaText}>
                    {ad.is_active ? '🟢 Active' : '🔴 Inactive'} • Limit: {ad.daily_view_limit}/day
                  </Text>
                </View>
              </View>
              <View style={styles.adActions}>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => openEditModal(ad)}
                >
                  <Edit size={18} color="#007AFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => deleteAd(ad.id)}
                >
                  <Trash2 size={18} color="#FF3B30" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingAd ? 'Edit Ad' : 'Create Ad'}
              </Text>
              <TouchableOpacity onPress={() => setShowModal(false)}>
                <X size={24} color="#000" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.form}>
              <Text style={styles.label}>Title *</Text>
              <TextInput
                style={styles.input}
                value={formData.title}
                onChangeText={(text) => setFormData({ ...formData, title: text })}
                placeholder="Earn 50 Tokens!"
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={formData.description}
                onChangeText={(text) => setFormData({ ...formData, description: text })}
                placeholder="Watch this video to earn tokens..."
                multiline
                numberOfLines={3}
              />

              <Text style={styles.label}>Image URL *</Text>
              <TextInput
                style={styles.input}
                value={formData.image_url}
                onChangeText={(text) => setFormData({ ...formData, image_url: text })}
                placeholder="https://images.pexels.com/..."
              />

              <Text style={styles.label}>Click URL</Text>
              <TextInput
                style={styles.input}
                value={formData.click_url}
                onChangeText={(text) => setFormData({ ...formData, click_url: text })}
                placeholder="https://example.com"
              />

              <Text style={styles.label}>Ad Type *</Text>
              <View style={styles.typeButtons}>
                {['video', 'interactive', 'image'].map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.typeButton,
                      formData.ad_type === type && styles.typeButtonActive,
                    ]}
                    onPress={() => setFormData({ ...formData, ad_type: type })}
                  >
                    <Text
                      style={[
                        styles.typeButtonText,
                        formData.ad_type === type && styles.typeButtonTextActive,
                      ]}
                    >
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Duration (seconds) *</Text>
              <TextInput
                style={styles.input}
                value={String(formData.duration_seconds)}
                onChangeText={(text) =>
                  setFormData({ ...formData, duration_seconds: parseInt(text) || 0 })
                }
                keyboardType="numeric"
                placeholder="30"
              />

              <Text style={styles.label}>Token Reward *</Text>
              <TextInput
                style={styles.input}
                value={String(formData.token_reward)}
                onChangeText={(text) =>
                  setFormData({ ...formData, token_reward: parseInt(text) || 0 })
                }
                keyboardType="numeric"
                placeholder="50"
              />

              <Text style={styles.label}>Daily View Limit *</Text>
              <TextInput
                style={styles.input}
                value={String(formData.daily_view_limit)}
                onChangeText={(text) =>
                  setFormData({ ...formData, daily_view_limit: parseInt(text) || 1 })
                }
                keyboardType="numeric"
                placeholder="10"
              />

              <Text style={styles.label}>Priority (higher = shown first)</Text>
              <TextInput
                style={styles.input}
                value={String(formData.priority)}
                onChangeText={(text) =>
                  setFormData({ ...formData, priority: parseInt(text) || 0 })
                }
                keyboardType="numeric"
                placeholder="5"
              />

              <View style={styles.switchRow}>
                <Text style={styles.label}>Active</Text>
                <Switch
                  value={formData.is_active}
                  onValueChange={(value) =>
                    setFormData({ ...formData, is_active: value })
                  }
                />
              </View>

              <TouchableOpacity style={styles.saveButton} onPress={saveAd}>
                <Text style={styles.saveButtonText}>
                  {editingAd ? 'Update Ad' : 'Create Ad'}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F2F2F7',
    borderRadius: 8,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
  },
  loadingText: {
    textAlign: 'center',
    color: '#8E8E93',
    paddingVertical: 20,
  },
  adsList: {
    maxHeight: 400,
  },
  adItem: {
    flexDirection: 'row',
    marginBottom: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    overflow: 'hidden',
  },
  adImage: {
    width: 80,
    height: 80,
    backgroundColor: '#E5E5EA',
  },
  adContent: {
    flex: 1,
    padding: 12,
    justifyContent: 'center',
  },
  adTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#000',
    marginBottom: 6,
  },
  adMeta: {
    gap: 2,
  },
  adMetaText: {
    fontSize: 11,
    color: '#8E8E93',
  },
  adActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 8,
  },
  iconButton: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E5EA',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#000',
  },
  form: {
    padding: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
    marginTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: '#E5E5EA',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#000',
    backgroundColor: '#F2F2F7',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  typeButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  typeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    backgroundColor: '#F2F2F7',
    alignItems: 'center',
  },
  typeButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  typeButtonTextActive: {
    color: '#FFF',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 16,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
