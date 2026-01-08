import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  RefreshControl,
  Alert,
} from 'react-native';
import {
  MessageSquare,
  Plus,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
  Send,
  ArrowLeft,
  AlertTriangle,
  Scale,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';

interface Enquiry {
  id: string;
  bet_reference: string | null;
  bet_type: string | null;
  enquiry_type: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  response_due_by: string;
  created_at: string;
  resolved_at: string | null;
}

interface EnquiryResponse {
  id: string;
  user_id: string;
  is_admin: boolean;
  message: string;
  created_at: string;
}

export default function SupportScreen() {
  const router = useRouter();
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showNewEnquiryModal, setShowNewEnquiryModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedEnquiry, setSelectedEnquiry] = useState<Enquiry | null>(null);
  const [responses, setResponses] = useState<EnquiryResponse[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<'enquiries' | 'disputes'>('enquiries');
  const [disputes, setDisputes] = useState<any[]>([]);
  const [showNewDisputeModal, setShowNewDisputeModal] = useState(false);
  const [newDispute, setNewDispute] = useState({
    betReference: '',
    disputeReason: 'incorrect_settlement',
    disputeDetails: '',
  });

  const [newEnquiry, setNewEnquiry] = useState({
    betReference: '',
    betType: 'general',
    enquiryType: 'question',
    subject: '',
    description: '',
  });

  useEffect(() => {
    if (activeTab === 'enquiries') {
      loadEnquiries();
    } else {
      loadDisputes();
    }
  }, [filterStatus, activeTab]);

  async function loadEnquiries() {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let query = supabase
        .from('bet_enquiries')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;

      if (error) throw error;
      setEnquiries(data || []);
    } catch (error: any) {
      console.error('Error loading enquiries:', error);
      Alert.alert('Error', 'Failed to load enquiries');
    } finally {
      setLoading(false);
    }
  }

  async function loadDisputes() {
    try {
      setLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase.rpc('get_user_disputes', {
        p_user_id: user.id
      });

      if (error) throw error;
      setDisputes(data || []);
    } catch (error: any) {
      console.error('Error loading disputes:', error);
      Alert.alert('Error', 'Failed to load disputes');
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    setRefreshing(true);
    if (activeTab === 'enquiries') {
      await loadEnquiries();
    } else {
      await loadDisputes();
    }
    setRefreshing(false);
  }

  async function submitDispute() {
    try {
      if (!newDispute.betReference.trim() || !newDispute.disputeDetails.trim()) {
        Alert.alert('Error', 'Please fill in all required fields');
        return;
      }

      const { data, error } = await supabase.rpc('submit_bet_dispute', {
        p_bet_reference: newDispute.betReference.trim().toUpperCase(),
        p_dispute_reason: newDispute.disputeReason,
        p_dispute_details: newDispute.disputeDetails.trim()
      });

      if (error) throw error;

      if (data.success) {
        Alert.alert(
          'Dispute Submitted',
          data.message,
          [
            {
              text: 'OK',
              onPress: () => {
                setShowNewDisputeModal(false);
                setNewDispute({
                  betReference: '',
                  disputeReason: 'incorrect_settlement',
                  disputeDetails: '',
                });
                loadDisputes();
              }
            }
          ]
        );
      } else {
        Alert.alert('Error', data.error || 'Failed to submit dispute');
      }
    } catch (error: any) {
      console.error('Error submitting dispute:', error);
      Alert.alert('Error', error.message || 'Failed to submit dispute');
    }
  }

  async function createEnquiry() {
    try {
      if (!newEnquiry.subject.trim() || !newEnquiry.description.trim()) {
        Alert.alert('Error', 'Please fill in all required fields');
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('bet_enquiries').insert({
        user_id: user.id,
        bet_reference: newEnquiry.betReference || null,
        bet_type: newEnquiry.betType,
        enquiry_type: newEnquiry.enquiryType,
        subject: newEnquiry.subject,
        description: newEnquiry.description,
      });

      if (error) throw error;

      Alert.alert('Success', 'Your enquiry has been submitted. We will respond within 5 days.');
      setShowNewEnquiryModal(false);
      setNewEnquiry({
        betReference: '',
        betType: 'general',
        enquiryType: 'question',
        subject: '',
        description: '',
      });
      loadEnquiries();
    } catch (error: any) {
      console.error('Error creating enquiry:', error);
      Alert.alert('Error', 'Failed to create enquiry');
    }
  }

  async function loadEnquiryDetail(enquiry: Enquiry) {
    try {
      setSelectedEnquiry(enquiry);
      setShowDetailModal(true);

      const { data, error } = await supabase
        .from('enquiry_responses')
        .select('*')
        .eq('enquiry_id', enquiry.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setResponses(data || []);
    } catch (error: any) {
      console.error('Error loading enquiry detail:', error);
    }
  }

  async function sendResponse() {
    try {
      if (!newMessage.trim() || !selectedEnquiry) return;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('enquiry_responses').insert({
        enquiry_id: selectedEnquiry.id,
        user_id: user.id,
        is_admin: false,
        message: newMessage,
      });

      if (error) throw error;

      setNewMessage('');
      loadEnquiryDetail(selectedEnquiry);
    } catch (error: any) {
      console.error('Error sending response:', error);
      Alert.alert('Error', 'Failed to send message');
    }
  }

  function getStatusIcon(status: string) {
    switch (status) {
      case 'resolved':
      case 'closed':
        return <CheckCircle size={20} color="#10B981" />;
      case 'in_progress':
        return <Clock size={20} color="#F59E0B" />;
      default:
        return <AlertCircle size={20} color="#EF4444" />;
    }
  }

  function getStatusColor(status: string) {
    switch (status) {
      case 'resolved':
      case 'closed':
        return '#10B981';
      case 'in_progress':
        return '#F59E0B';
      default:
        return '#EF4444';
    }
  }

  function getPriorityColor(priority: string) {
    switch (priority) {
      case 'urgent':
        return '#DC2626';
      case 'high':
        return '#F59E0B';
      case 'medium':
        return '#3B82F6';
      default:
        return '#6B7280';
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <ArrowLeft size={24} color="#007AFF" />
          </TouchableOpacity>
          <Text style={styles.title}>Support</Text>
        </View>
        <TouchableOpacity
          style={styles.newButton}
          onPress={() => activeTab === 'enquiries' ? setShowNewEnquiryModal(true) : setShowNewDisputeModal(true)}
        >
          <Plus size={20} color="#FFF" />
          <Text style={styles.newButtonText}>{activeTab === 'enquiries' ? 'New Enquiry' : 'New Dispute'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'enquiries' && styles.tabButtonActive]}
          onPress={() => setActiveTab('enquiries')}
        >
          <MessageSquare size={18} color={activeTab === 'enquiries' ? '#007AFF' : '#6B7280'} />
          <Text style={[styles.tabButtonText, activeTab === 'enquiries' && styles.tabButtonTextActive]}>
            Enquiries
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'disputes' && styles.tabButtonActive]}
          onPress={() => setActiveTab('disputes')}
        >
          <Scale size={18} color={activeTab === 'disputes' ? '#007AFF' : '#6B7280'} />
          <Text style={[styles.tabButtonText, activeTab === 'disputes' && styles.tabButtonTextActive]}>
            Bet Disputes
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        {['all', 'open', 'in_progress', 'resolved'].map((status) => (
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

      <ScrollView
        style={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {activeTab === 'enquiries' ? (
          enquiries.length === 0 ? (
            <View style={styles.emptyState}>
              <MessageSquare size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>No enquiries yet</Text>
              <Text style={styles.emptySubtext}>
                Create an enquiry if you have any questions or issues
              </Text>
            </View>
          ) : (
            enquiries.map((enquiry) => (
              <TouchableOpacity
                key={enquiry.id}
                style={styles.enquiryCard}
                onPress={() => loadEnquiryDetail(enquiry)}
              >
                <View style={styles.enquiryHeader}>
                  <View style={styles.enquiryStatus}>
                    {getStatusIcon(enquiry.status)}
                    <Text
                      style={[
                        styles.statusText,
                        { color: getStatusColor(enquiry.status) },
                      ]}
                    >
                      {enquiry.status}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.priorityBadge,
                      { backgroundColor: getPriorityColor(enquiry.priority) },
                    ]}
                  >
                    <Text style={styles.priorityText}>{enquiry.priority}</Text>
                  </View>
                </View>

                <Text style={styles.enquirySubject}>{enquiry.subject}</Text>
                <Text style={styles.enquiryType} numberOfLines={1}>
                  {enquiry.enquiry_type.replace('_', ' ')}
                  {enquiry.bet_reference && ` • Bet: ${enquiry.bet_reference}`}
                </Text>
                <Text style={styles.enquiryDate}>
                  {new Date(enquiry.created_at).toLocaleDateString()}
                </Text>
              </TouchableOpacity>
            ))
          )
        ) : (
          disputes.length === 0 ? (
            <View style={styles.emptyState}>
              <Scale size={48} color="#9CA3AF" />
              <Text style={styles.emptyText}>No disputes submitted</Text>
              <Text style={styles.emptySubtext}>
                Submit a dispute if you believe a bet was settled incorrectly
              </Text>
            </View>
          ) : (
            disputes.map((dispute) => (
              <View key={dispute.id} style={styles.disputeCard}>
                <View style={styles.enquiryHeader}>
                  <View style={styles.enquiryStatus}>
                    {getStatusIcon(dispute.status)}
                    <Text
                      style={[
                        styles.statusText,
                        { color: getStatusColor(dispute.status) },
                      ]}
                    >
                      {dispute.status}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.priorityBadge,
                      { backgroundColor: getPriorityColor(dispute.priority) },
                    ]}
                  >
                    <Text style={styles.priorityText}>{dispute.priority}</Text>
                  </View>
                </View>

                <View style={styles.disputeBetRef}>
                  <AlertTriangle size={16} color="#EF4444" />
                  <Text style={styles.disputeBetRefText}>Bet: {dispute.bet_reference}</Text>
                </View>

                <Text style={styles.disputeReason}>
                  {dispute.dispute_reason.replace(/_/g, ' ').toUpperCase()}
                </Text>
                <Text style={styles.disputeDetails} numberOfLines={2}>
                  {dispute.dispute_details}
                </Text>

                {dispute.bet_details && (
                  <View style={styles.disputeBetInfo}>
                    <Text style={styles.disputeBetInfoText}>
                      Stake: {dispute.bet_details.stake || dispute.bet_details.total_stake} tokens
                    </Text>
                    <Text style={styles.disputeBetInfoText}>
                      Status: {dispute.bet_details.status}
                    </Text>
                  </View>
                )}

                {dispute.admin_notes && (
                  <View style={styles.adminNotesContainer}>
                    <Text style={styles.adminNotesLabel}>Admin Response:</Text>
                    <Text style={styles.adminNotesText}>{dispute.admin_notes}</Text>
                  </View>
                )}

                <Text style={styles.enquiryDate}>
                  {new Date(dispute.created_at).toLocaleDateString()}
                </Text>
              </View>
            ))
          )
        )}
      </ScrollView>

      <Modal
        visible={showNewEnquiryModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Enquiry</Text>
            <TouchableOpacity onPress={() => setShowNewEnquiryModal(false)}>
              <X size={24} color="#000" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <Text style={styles.label}>
              Bet Reference <Text style={styles.optional}>(optional)</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., BT123456"
              value={newEnquiry.betReference}
              onChangeText={(text) =>
                setNewEnquiry({ ...newEnquiry, betReference: text })
              }
              autoCapitalize="characters"
            />

            <Text style={styles.label}>Enquiry Type</Text>
            <View style={styles.pickerContainer}>
              {['question', 'discrepancy', 'settlement_issue', 'bug', 'other'].map(
                (type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.pickerOption,
                      newEnquiry.enquiryType === type &&
                        styles.pickerOptionActive,
                    ]}
                    onPress={() =>
                      setNewEnquiry({ ...newEnquiry, enquiryType: type })
                    }
                  >
                    <Text
                      style={[
                        styles.pickerOptionText,
                        newEnquiry.enquiryType === type &&
                          styles.pickerOptionTextActive,
                      ]}
                    >
                      {type.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                )
              )}
            </View>

            <Text style={styles.label}>Subject</Text>
            <TextInput
              style={styles.input}
              placeholder="Brief description of your issue"
              value={newEnquiry.subject}
              onChangeText={(text) =>
                setNewEnquiry({ ...newEnquiry, subject: text })
              }
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Please provide detailed information about your enquiry"
              value={newEnquiry.description}
              onChangeText={(text) =>
                setNewEnquiry({ ...newEnquiry, description: text })
              }
              multiline
              numberOfLines={6}
              textAlignVertical="top"
            />

            <Text style={styles.responseTime}>
              Expected response time: within 5 days
            </Text>

            <TouchableOpacity
              style={styles.submitButton}
              onPress={createEnquiry}
            >
              <Text style={styles.submitButtonText}>Submit Enquiry</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <Modal
        visible={showDetailModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Enquiry Details</Text>
            <TouchableOpacity onPress={() => setShowDetailModal(false)}>
              <X size={24} color="#000" />
            </TouchableOpacity>
          </View>

          {selectedEnquiry && (
            <>
              <View style={styles.detailHeader}>
                <Text style={styles.detailSubject}>
                  {selectedEnquiry.subject}
                </Text>
                <View style={styles.detailMeta}>
                  <View
                    style={[
                      styles.detailStatus,
                      {
                        backgroundColor: getStatusColor(selectedEnquiry.status),
                      },
                    ]}
                  >
                    <Text style={styles.detailStatusText}>
                      {selectedEnquiry.status}
                    </Text>
                  </View>
                  {selectedEnquiry.bet_reference && (
                    <Text style={styles.detailBetRef}>
                      Bet: {selectedEnquiry.bet_reference}
                    </Text>
                  )}
                </View>
                <Text style={styles.detailDescription}>
                  {selectedEnquiry.description}
                </Text>
              </View>

              <ScrollView style={styles.responsesList}>
                <Text style={styles.responsesTitle}>Conversation</Text>
                {responses.map((response) => (
                  <View
                    key={response.id}
                    style={[
                      styles.responseCard,
                      response.is_admin && styles.responseCardAdmin,
                    ]}
                  >
                    <Text
                      style={[
                        styles.responseLabel,
                        response.is_admin && styles.responseLabelAdmin,
                      ]}
                    >
                      {response.is_admin ? 'Support Team' : 'You'}
                    </Text>
                    <Text style={styles.responseMessage}>{response.message}</Text>
                    <Text style={styles.responseTimeText}>
                      {new Date(response.created_at).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </ScrollView>

              {selectedEnquiry.status !== 'closed' &&
                selectedEnquiry.status !== 'resolved' && (
                  <View style={styles.responseInput}>
                    <TextInput
                      style={styles.messageInput}
                      placeholder="Type your message..."
                      value={newMessage}
                      onChangeText={setNewMessage}
                      multiline
                    />
                    <TouchableOpacity
                      style={styles.sendButton}
                      onPress={sendResponse}
                      disabled={!newMessage.trim()}
                    >
                      <Send
                        size={20}
                        color={newMessage.trim() ? '#007AFF' : '#9CA3AF'}
                      />
                    </TouchableOpacity>
                  </View>
                )}
            </>
          )}
        </View>
      </Modal>

      <Modal
        visible={showNewDisputeModal}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Submit Bet Dispute</Text>
            <TouchableOpacity onPress={() => setShowNewDisputeModal(false)}>
              <X size={24} color="#000" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <View style={styles.disputeWarning}>
              <AlertTriangle size={20} color="#DC2626" />
              <Text style={styles.disputeWarningText}>
                Only submit a dispute if you believe your bet was settled incorrectly or there was a technical error
              </Text>
            </View>

            <Text style={styles.label}>
              Bet Reference <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., RB-ABC123"
              value={newDispute.betReference}
              onChangeText={(text) =>
                setNewDispute({ ...newDispute, betReference: text })
              }
              autoCapitalize="characters"
            />

            <Text style={styles.label}>Dispute Reason</Text>
            <View style={styles.pickerContainer}>
              {[
                { value: 'incorrect_settlement', label: 'Incorrect Settlement' },
                { value: 'wrong_odds', label: 'Wrong Odds Applied' },
                { value: 'technical_error', label: 'Technical Error' },
                { value: 'missing_payout', label: 'Missing Payout' },
                { value: 'bet_not_placed', label: 'Bet Not Placed' },
                { value: 'other', label: 'Other' },
              ].map((reason) => (
                <TouchableOpacity
                  key={reason.value}
                  style={[
                    styles.pickerOption,
                    newDispute.disputeReason === reason.value &&
                      styles.pickerOptionActive,
                  ]}
                  onPress={() =>
                    setNewDispute({ ...newDispute, disputeReason: reason.value })
                  }
                >
                  <Text
                    style={[
                      styles.pickerOptionText,
                      newDispute.disputeReason === reason.value &&
                        styles.pickerOptionTextActive,
                    ]}
                  >
                    {reason.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>
              Details <Text style={styles.required}>*</Text>
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Provide detailed information about the issue, including:\n• What happened\n• What should have happened\n• Any evidence or screenshots"
              value={newDispute.disputeDetails}
              onChangeText={(text) =>
                setNewDispute({ ...newDispute, disputeDetails: text })
              }
              multiline
              numberOfLines={8}
              textAlignVertical="top"
            />

            <Text style={styles.responseTime}>
              Disputes are reviewed by an admin within 24 hours
            </Text>

            <TouchableOpacity
              style={styles.submitButton}
              onPress={submitDispute}
            >
              <Text style={styles.submitButtonText}>Submit Dispute</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    padding: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#111827',
  },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  newButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  filterContainer: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
    backgroundColor: '#FFF',
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    textTransform: 'capitalize',
  },
  filterButtonTextActive: {
    color: '#FFF',
  },
  list: {
    flex: 1,
    padding: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 8,
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  enquiryCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  enquiryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  enquiryStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  priorityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  priorityText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  enquirySubject: {
    fontSize: 16,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 4,
  },
  enquiryType: {
    fontSize: 14,
    color: '#6B7280',
    marginBottom: 8,
    textTransform: 'capitalize',
  },
  enquiryDate: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#FFF',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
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
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
    marginTop: 16,
  },
  optional: {
    fontWeight: '400',
    color: '#9CA3AF',
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#111827',
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
  },
  pickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pickerOptionActive: {
    backgroundColor: '#EFF6FF',
    borderColor: '#007AFF',
  },
  pickerOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    textTransform: 'capitalize',
  },
  pickerOptionTextActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  responseTime: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 24,
    marginBottom: 8,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 32,
  },
  submitButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  detailHeader: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  detailSubject: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
  },
  detailMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  detailStatus: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  detailStatusText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  detailBetRef: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  detailDescription: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
  },
  responsesList: {
    flex: 1,
    padding: 20,
  },
  responsesTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },
  responseCard: {
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  responseCardAdmin: {
    backgroundColor: '#EFF6FF',
  },
  responseLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 6,
  },
  responseLabelAdmin: {
    color: '#007AFF',
  },
  responseMessage: {
    fontSize: 15,
    color: '#111827',
    lineHeight: 22,
    marginBottom: 6,
  },
  responseTimeText: {
    fontSize: 11,
    color: '#9CA3AF',
  },
  responseInput: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    gap: 12,
  },
  messageInput: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 16,
    maxHeight: 100,
  },
  sendButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabButtonActive: {
    borderBottomColor: '#007AFF',
  },
  tabButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
  },
  tabButtonTextActive: {
    color: '#007AFF',
  },
  disputeCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },
  disputeBetRef: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
    backgroundColor: '#FEF2F2',
    padding: 10,
    borderRadius: 8,
  },
  disputeBetRefText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
    letterSpacing: 0.5,
  },
  disputeReason: {
    fontSize: 15,
    fontWeight: '600',
    color: '#DC2626',
    marginBottom: 8,
  },
  disputeDetails: {
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
    marginBottom: 12,
  },
  disputeBetInfo: {
    backgroundColor: '#F9FAFB',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  disputeBetInfoText: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 4,
  },
  adminNotesContainer: {
    backgroundColor: '#ECFDF5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#10B981',
  },
  adminNotesLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  adminNotesText: {
    fontSize: 14,
    color: '#065F46',
    lineHeight: 20,
  },
  disputeWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: '#FEF2F2',
    padding: 14,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  disputeWarningText: {
    flex: 1,
    fontSize: 14,
    color: '#991B1B',
    lineHeight: 20,
  },
  required: {
    color: '#EF4444',
    fontWeight: '700',
  },
});
