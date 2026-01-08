import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
} from 'react-native';
import { Scale, CheckCircle, XCircle, AlertTriangle, X } from 'lucide-react-native';
import { supabase } from '@/lib/supabase';

interface Dispute {
  id: string;
  user_id: string;
  username: string;
  bet_type: string;
  bet_id: string;
  bet_reference: string;
  dispute_reason: string;
  dispute_details: string;
  status: string;
  priority: string;
  admin_notes: string | null;
  resolved_by: string | null;
  resolver_username: string | null;
  resolution_action: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  metadata: any;
  bet_details: any;
}

export function DisputeManagement() {
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
  const [showResolveModal, setShowResolveModal] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [resolutionAction, setResolutionAction] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('pending');

  useEffect(() => {
    loadDisputes();
  }, [filterStatus]);

  async function loadDisputes() {
    try {
      setLoading(true);
      const { data, error } = await supabase.rpc('get_user_disputes', {
        p_user_id: null
      });

      if (error) throw error;

      let filtered = data || [];
      if (filterStatus !== 'all') {
        filtered = filtered.filter((d: Dispute) => d.status === filterStatus);
      }

      setDisputes(filtered);
    } catch (error: any) {
      console.error('Error loading disputes:', error);
      Alert.alert('Error', 'Failed to load disputes');
    } finally {
      setLoading(false);
    }
  }

  async function resolveDispute(status: 'resolved' | 'rejected') {
    if (!selectedDispute) return;

    if (!adminNotes.trim()) {
      Alert.alert('Error', 'Please provide admin notes explaining the resolution');
      return;
    }

    try {
      const { data, error } = await supabase.rpc('resolve_bet_dispute', {
        p_dispute_id: selectedDispute.id,
        p_status: status,
        p_admin_notes: adminNotes.trim(),
        p_resolution_action: resolutionAction.trim() || null
      });

      if (error) throw error;

      if (data.success) {
        Alert.alert(
          'Success',
          `Dispute ${status} successfully`,
          [
            {
              text: 'OK',
              onPress: () => {
                setShowResolveModal(false);
                setSelectedDispute(null);
                setAdminNotes('');
                setResolutionAction('');
                loadDisputes();
              }
            }
          ]
        );
      } else {
        Alert.alert('Error', data.error || 'Failed to resolve dispute');
      }
    } catch (error: any) {
      console.error('Error resolving dispute:', error);
      Alert.alert('Error', error.message || 'Failed to resolve dispute');
    }
  }

  function getPriorityColor(priority: string): string {
    switch (priority) {
      case 'urgent': return '#DC2626';
      case 'high': return '#F59E0B';
      case 'medium': return '#3B82F6';
      default: return '#6B7280';
    }
  }

  function formatDate(dateString: string): string {
    return new Date(dateString).toLocaleString();
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Scale color="#3b82f6" size={24} />
        <Text style={styles.headerTitle}>Bet Disputes</Text>
      </View>

      <Text style={styles.description}>
        Review and resolve bet disputes submitted by users
      </Text>

      <View style={styles.filterContainer}>
        {['all', 'pending', 'under_review', 'resolved', 'rejected'].map((status) => (
          <TouchableOpacity
            key={status}
            style={[
              styles.filterButton,
              filterStatus === status && styles.filterButtonActive,
            ]}
            onPress={() => setFilterStatus(status)}
          >
            <Text
              style={[
                styles.filterButtonText,
                filterStatus === status && styles.filterButtonTextActive,
              ]}
            >
              {status === 'all' ? 'All' : status.replace('_', ' ')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={styles.disputesList}>
        {loading ? (
          <Text style={styles.loadingText}>Loading disputes...</Text>
        ) : disputes.length === 0 ? (
          <Text style={styles.emptyText}>No {filterStatus !== 'all' ? filterStatus : ''} disputes found</Text>
        ) : (
          disputes.map((dispute) => (
            <View key={dispute.id} style={styles.disputeCard}>
              <View style={styles.disputeHeader}>
                <View style={styles.disputeRef}>
                  <AlertTriangle size={16} color="#EF4444" />
                  <Text style={styles.disputeRefText}>{dispute.bet_reference}</Text>
                </View>
                <View
                  style={[
                    styles.priorityBadge,
                    { backgroundColor: getPriorityColor(dispute.priority) }
                  ]}
                >
                  <Text style={styles.priorityText}>{dispute.priority}</Text>
                </View>
              </View>

              <View style={styles.userInfo}>
                <Text style={styles.userInfoLabel}>User:</Text>
                <Text style={styles.userInfoText}>{dispute.username || 'Unknown'}</Text>
              </View>

              <Text style={styles.disputeReason}>
                {dispute.dispute_reason.replace(/_/g, ' ').toUpperCase()}
              </Text>
              <Text style={styles.disputeDetails}>{dispute.dispute_details}</Text>

              {dispute.bet_details && (
                <View style={styles.betInfo}>
                  <Text style={styles.betInfoTitle}>Bet Details:</Text>
                  <Text style={styles.betInfoText}>
                    Type: {dispute.bet_type.replace('_', ' ')}
                  </Text>
                  <Text style={styles.betInfoText}>
                    Stake: {dispute.bet_details.stake || dispute.bet_details.total_stake} tokens
                  </Text>
                  <Text style={styles.betInfoText}>
                    Status: {dispute.bet_details.status}
                  </Text>
                  {dispute.bet_details.selection && (
                    <Text style={styles.betInfoText}>
                      Selection: {dispute.bet_details.selection}
                    </Text>
                  )}
                </View>
              )}

              <View style={styles.metaInfo}>
                <Text style={styles.metaText}>Submitted: {formatDate(dispute.created_at)}</Text>
                {dispute.resolved_at && (
                  <Text style={styles.metaText}>Resolved: {formatDate(dispute.resolved_at)}</Text>
                )}
              </View>

              {dispute.admin_notes && (
                <View style={styles.adminNotesContainer}>
                  <Text style={styles.adminNotesLabel}>Admin Notes:</Text>
                  <Text style={styles.adminNotesText}>{dispute.admin_notes}</Text>
                  {dispute.resolver_username && (
                    <Text style={styles.resolverText}>- {dispute.resolver_username}</Text>
                  )}
                </View>
              )}

              {dispute.status === 'pending' || dispute.status === 'under_review' ? (
                <TouchableOpacity
                  style={styles.reviewButton}
                  onPress={() => {
                    setSelectedDispute(dispute);
                    setShowResolveModal(true);
                  }}
                >
                  <Text style={styles.reviewButtonText}>Review & Resolve</Text>
                </TouchableOpacity>
              ) : (
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: dispute.status === 'resolved' ? '#10B981' : '#6B7280' }
                ]}>
                  <Text style={styles.statusText}>{dispute.status.toUpperCase()}</Text>
                </View>
              )}
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={showResolveModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Resolve Dispute</Text>
            <TouchableOpacity onPress={() => {
              setShowResolveModal(false);
              setSelectedDispute(null);
              setAdminNotes('');
              setResolutionAction('');
            }}>
              <X size={24} color="#000" />
            </TouchableOpacity>
          </View>

          {selectedDispute && (
            <ScrollView style={styles.modalContent}>
              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Dispute Information</Text>
                <Text style={styles.modalText}>Bet Reference: {selectedDispute.bet_reference}</Text>
                <Text style={styles.modalText}>User: {selectedDispute.username}</Text>
                <Text style={styles.modalText}>Reason: {selectedDispute.dispute_reason.replace(/_/g, ' ')}</Text>
                <Text style={styles.modalText}>Details: {selectedDispute.dispute_details}</Text>
              </View>

              <View style={styles.modalSection}>
                <Text style={styles.modalLabel}>Admin Notes (Required) *</Text>
                <TextInput
                  style={[styles.modalInput, styles.modalTextArea]}
                  placeholder="Explain your decision and any actions taken..."
                  value={adminNotes}
                  onChangeText={setAdminNotes}
                  multiline
                  numberOfLines={6}
                  textAlignVertical="top"
                />
              </View>

              <View style={styles.modalSection}>
                <Text style={styles.modalLabel}>Resolution Action (Optional)</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="e.g., 'Bet manually settled as won' or 'No action required'"
                  value={resolutionAction}
                  onChangeText={setResolutionAction}
                />
              </View>

              <View style={styles.actionButtons}>
                <TouchableOpacity
                  style={[styles.actionButton, styles.resolveButton]}
                  onPress={() => resolveDispute('resolved')}
                >
                  <CheckCircle size={20} color="#FFF" />
                  <Text style={styles.actionButtonText}>Resolve</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, styles.rejectButton]}
                  onPress={() => resolveDispute('rejected')}
                >
                  <XCircle size={20} color="#FFF" />
                  <Text style={styles.actionButtonText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  description: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
  },
  filterContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  filterButton: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
  },
  filterButtonActive: {
    backgroundColor: '#3b82f6',
  },
  filterButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    textTransform: 'capitalize',
  },
  filterButtonTextActive: {
    color: '#fff',
  },
  disputesList: {
    maxHeight: 600,
  },
  loadingText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    padding: 20,
  },
  disputeCard: {
    backgroundColor: '#fef2f2',
    borderRadius: 8,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#ef4444',
  },
  disputeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  disputeRef: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  disputeRefText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#dc2626',
    letterSpacing: 0.5,
  },
  priorityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  priorityText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  userInfoLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  userInfoText: {
    fontSize: 13,
    color: '#374151',
    fontWeight: '600',
  },
  disputeReason: {
    fontSize: 14,
    fontWeight: '600',
    color: '#dc2626',
    marginBottom: 8,
  },
  disputeDetails: {
    fontSize: 13,
    color: '#4b5563',
    lineHeight: 20,
    marginBottom: 12,
  },
  betInfo: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  betInfoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 8,
  },
  betInfoText: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  metaInfo: {
    marginBottom: 12,
  },
  metaText: {
    fontSize: 11,
    color: '#9ca3af',
    marginBottom: 2,
  },
  adminNotesContainer: {
    backgroundColor: '#ecfdf5',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  adminNotesLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#047857',
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  adminNotesText: {
    fontSize: 12,
    color: '#065f46',
    lineHeight: 18,
  },
  resolverText: {
    fontSize: 11,
    color: '#059669',
    fontStyle: 'italic',
    marginTop: 4,
  },
  reviewButton: {
    backgroundColor: '#3b82f6',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  reviewButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  statusBadge: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  modalSection: {
    marginBottom: 24,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  modalText: {
    fontSize: 14,
    color: '#4b5563',
    marginBottom: 6,
    lineHeight: 20,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  modalInput: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#111827',
  },
  modalTextArea: {
    height: 120,
    textAlignVertical: 'top',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 32,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 8,
    gap: 8,
  },
  resolveButton: {
    backgroundColor: '#10b981',
  },
  rejectButton: {
    backgroundColor: '#6b7280',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
