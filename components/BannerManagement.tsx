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
} from 'react-native';
import { Plus, Edit, Trash2, X } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface Banner {
  id: string;
  title: string;
  description: string;
  type: string;
  is_active: boolean;
  priority: number;
  background_color: string;
  text_color: string;
  start_date: string;
  end_date: string | null;
  url: string | null;
  button_text: string | null;
}

export default function BannerManagement() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    type: 'competition',
    is_active: true,
    priority: 10,
    background_color: '#FF9500',
    text_color: '#FFFFFF',
    end_date: '',
    url: '',
    button_text: 'Learn More',
  });

  useEffect(() => {
    loadBanners();
  }, []);

  async function loadBanners() {
    try {
      const { data, error } = await supabase
        .from('banners')
        .select('*')
        .order('priority', { ascending: false });

      if (error) throw error;
      setBanners(data || []);
    } catch (error) {
      console.error('Error loading banners:', error);
    } finally {
      setLoading(false);
    }
  }

  function openCreateModal() {
    setEditingBanner(null);
    setFormData({
      title: '',
      description: '',
      type: 'competition',
      is_active: true,
      priority: 10,
      background_color: '#FF9500',
      text_color: '#FFFFFF',
      end_date: '',
      url: '',
      button_text: 'Learn More',
    });
    setShowModal(true);
  }

  function openEditModal(banner: Banner) {
    setEditingBanner(banner);
    setFormData({
      title: banner.title,
      description: banner.description,
      type: banner.type,
      is_active: banner.is_active,
      priority: banner.priority,
      background_color: banner.background_color,
      text_color: banner.text_color,
      end_date: banner.end_date || '',
      url: banner.url || '',
      button_text: banner.button_text || 'Learn More',
    });
    setShowModal(true);
  }

  async function saveBanner() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const bannerData = {
        title: formData.title,
        description: formData.description,
        type: formData.type,
        is_active: formData.is_active,
        priority: formData.priority,
        background_color: formData.background_color,
        text_color: formData.text_color,
        end_date: formData.end_date || null,
        url: formData.url || null,
        button_text: formData.button_text || 'Learn More',
        ...(editingBanner ? {} : { created_by: user.id }),
      };

      if (editingBanner) {
        await supabase
          .from('banners')
          .update(bannerData)
          .eq('id', editingBanner.id);
      } else {
        await supabase.from('banners').insert(bannerData);
      }

      setShowModal(false);
      loadBanners();
    } catch (error) {
      console.error('Error saving banner:', error);
    }
  }

  async function deleteBanner(id: string) {
    try {
      await supabase.from('banners').delete().eq('id', id);
      loadBanners();
    } catch (error) {
      console.error('Error deleting banner:', error);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Competition Banners</Text>
        <TouchableOpacity style={styles.addButton} onPress={openCreateModal}>
          <Plus size={20} color="#007AFF" />
          <Text style={styles.addButtonText}>Add Banner</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <Text style={styles.loadingText}>Loading...</Text>
      ) : (
        <ScrollView style={styles.bannerList}>
          {banners.map((banner) => (
            <View key={banner.id} style={styles.bannerItem}>
              <View
                style={[
                  styles.bannerPreview,
                  { backgroundColor: banner.background_color },
                ]}
              >
                <Text
                  style={[styles.bannerPreviewTitle, { color: banner.text_color }]}
                  numberOfLines={1}
                >
                  {banner.title}
                </Text>
                {banner.description && (
                  <Text
                    style={[styles.bannerPreviewDesc, { color: banner.text_color }]}
                    numberOfLines={2}
                  >
                    {banner.description}
                  </Text>
                )}
              </View>
              <View style={styles.bannerControls}>
                <View style={styles.bannerInfo}>
                  <Text style={styles.bannerStatus}>
                    {banner.is_active ? '🟢 Active' : '🔴 Inactive'}
                  </Text>
                  <Text style={styles.bannerPriority}>Priority: {banner.priority}</Text>
                </View>
                <View style={styles.bannerActions}>
                  <TouchableOpacity
                    style={styles.iconButton}
                    onPress={() => openEditModal(banner)}
                  >
                    <Edit size={18} color="#007AFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconButton}
                    onPress={() => deleteBanner(banner.id)}
                  >
                    <Trash2 size={18} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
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
                {editingBanner ? 'Edit Banner' : 'Create Banner'}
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
                placeholder="Weekly Competition Prize"
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={formData.description}
                onChangeText={(text) => setFormData({ ...formData, description: text })}
                placeholder="Top 3 players win prizes!"
                multiline
                numberOfLines={3}
              />

              <Text style={styles.label}>Priority (higher = shown first)</Text>
              <TextInput
                style={styles.input}
                value={String(formData.priority)}
                onChangeText={(text) =>
                  setFormData({ ...formData, priority: parseInt(text) || 0 })
                }
                keyboardType="numeric"
                placeholder="10"
              />

              <Text style={styles.label}>Background Color</Text>
              <TextInput
                style={styles.input}
                value={formData.background_color}
                onChangeText={(text) =>
                  setFormData({ ...formData, background_color: text })
                }
                placeholder="#FF9500"
              />

              <Text style={styles.label}>Text Color</Text>
              <TextInput
                style={styles.input}
                value={formData.text_color}
                onChangeText={(text) => setFormData({ ...formData, text_color: text })}
                placeholder="#FFFFFF"
              />

              <Text style={styles.label}>URL (Optional - for affiliate links)</Text>
              <TextInput
                style={styles.input}
                value={formData.url}
                onChangeText={(text) => setFormData({ ...formData, url: text })}
                placeholder="https://example.com/affiliate-link"
                autoCapitalize="none"
                autoCorrect={false}
              />

              <Text style={styles.label}>Button Text</Text>
              <TextInput
                style={styles.input}
                value={formData.button_text}
                onChangeText={(text) => setFormData({ ...formData, button_text: text })}
                placeholder="Learn More"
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

              <TouchableOpacity style={styles.saveButton} onPress={saveBanner}>
                <Text style={styles.saveButtonText}>
                  {editingBanner ? 'Update Banner' : 'Create Banner'}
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
  bannerList: {
    maxHeight: 400,
  },
  bannerItem: {
    marginBottom: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E5EA',
    overflow: 'hidden',
  },
  bannerPreview: {
    padding: 12,
  },
  bannerPreviewTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  bannerPreviewDesc: {
    fontSize: 12,
    fontWeight: '500',
    opacity: 0.9,
  },
  bannerControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#F2F2F7',
  },
  bannerInfo: {
    gap: 4,
  },
  bannerStatus: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000',
  },
  bannerPriority: {
    fontSize: 11,
    color: '#8E8E93',
  },
  bannerActions: {
    flexDirection: 'row',
    gap: 8,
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
