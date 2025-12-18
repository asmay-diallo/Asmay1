
import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  Image,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { useAuth } from "@/hooks/useAuth";
import { useSocket } from "@/hooks/useSocket";
import { signalAPI } from "@/services/api";
import { useRouter } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";

interface User {
  _id: string;
  username: string;
  profilePicture?: string;
  interests?: string[];
}

interface Signal {
  _id: string;
  fromUserId: User;
  toUserId: string;
  message?: string;
  status: "pending" | "accepted" | "ignored" | "expired";
  createdAt: string;
  expiresAt: string;
  chatId?: string;
  viewed?: boolean;
  commonInterests?: string[];
}

interface NotificationItem extends Signal {
  isNew?: boolean;
}

const NotificationsScreen: React.FC = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [processingSignal, setProcessingSignal] = useState<string | null>(null);

  const { user } = useAuth();
  const { socket, isConnected } = useSocket();
  const router = useRouter();

  // 🔥 CORRECTION : Charger les notifications à chaque focus
  useFocusEffect(
    useCallback(() => {
      // console.log("🔄 Focus sur l'écran - Chargement des notifications");
      loadNotifications();
    }, [])
  );

  useEffect(() => {
    loadNotifications()
    setupSocketListeners();

    return () => {
      if (socket) {
        socket.off("new_signal");
        socket.off("signal_accepted");
        socket.off("signal_updated");
      }
    };
  }, [socket, user?._id]);

  const setupSocketListeners = (): void => {
    if (socket) {
      socket.on("new_signal", (signalData: Signal) => {
        console.log("📨 Nouveau signal reçu en temps réel!", signalData);

        if (signalData.toUserId === user?._id) {
          const newNotification: NotificationItem = {
            ...signalData,
            isNew: true,
          };

          setNotifications((prev) => {
            if (prev.some((notif) => notif._id === signalData._id)) {
              return prev;
            }
            return [newNotification, ...prev];
          });
        }
      });

      socket.on("signal_accepted", (data: any) => {
        console.log("✅ Votre signal a été accepté!", data);
      //  Recharger pour voir les changements
        loadNotifications();
      });

      // 🔥 NOUVEAU : Écouter les mises à jour de statut
      socket.on("signal_updated", (updatedSignal: Signal) => {
        console.log("🔄 Signal mis à jour:", updatedSignal);
        setNotifications((prev) =>
          prev.map((notif) =>
            notif._id === updatedSignal._id
              ? { ...updatedSignal, isNew: false }
              : notif
          )
        );
      });
    }
  };

  const loadNotifications = async (): Promise<void> => {
    try {
      // setLoading(true);
      const response = await signalAPI.getReceivedSignals();

      console.log("📡 Réponse API notifications:", response.data);

      if (response.data && response.data.success) {
        const signals: Signal[] = response.data.data || [];

        const notificationItems: NotificationItem[] = signals.map((signal) => ({
          ...signal,
          isNew: !signal.viewed && signal.status === "pending",
        }));

        setNotifications(notificationItems);
        console.log("✅ Notifications chargées:", notificationItems.length);
      } else {
        throw new Error("Format de réponse invalide");
      }
    } catch (error: any) {
      // console.error("❌ Erreur chargement notifications:", error);

      if (error.response?.status === 401) {
        Alert.alert("Session expirée", "Veuillez vous reconnecter");
        return;
      }

      Alert.alert("Erreur", "Veuillez réessayer !");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };
  //

  const handleAcceptSignal = async (signalId: string): Promise<void> => {
    try {
      setProcessingSignal(signalId);
      console.log("🔄 Acceptation du signal:", signalId);

      const response = await signalAPI.respond(signalId, "accepted");
      console.log("✅ Réponse acceptation COMPLÈTE:", response.data);

      // Extraction correcte du chatId selon la structure réelle
      const responseData = response.data.data;
        let chatId = responseData?.chatId

      console.log("💬 ChatId extrait:", chatId);
      console.log("📊 Structure complète de data:", responseData);

      if (response.data.success) {
        // 🔥 CORRECTION : Mise à jour avec la bonne structure
        setNotifications((prev) =>
          prev.map((notif) =>
            notif._id === signalId
              ? {
                  ...notif,
                  status: "accepted" as const,
                  chatId: chatId, // Utiliser le chatId extrait
                  isNew: false,
                }
              : notif
          )
        );


        // Recharger pour synchronisation
        setTimeout(async () => { 
          await loadNotifications(); // Recharger les données fraîches
        
        // 🔥 CORRECTION : Navigation conditionnelle après rechargement
        if (chatId) {
          console.log("🚀 Navigation immédiate vers le chat:", chatId);
          router.navigate({
            pathname: "/(main)/chat/[id]",
            params: { id: chatId },
          });
        } else {
          console.warn("⚠️ ChatId non trouvé, vérification dans les données rechargées...");
          // Le chatId sera disponible après le rechargement
        }
        }, 100);

        // Navigation vers le chat si chatId disponible
        if (chatId) {
          setTimeout(() => {
            // console.log("🚀 Navigation vers le chat:", chatId);
            router.navigate({
              pathname: "/(main)/chat/[id]",
              params: { id: chatId },
            });
          }, 1000);
        } else {
          // console.warn(
          //   "⚠️ Acceptation réussie mais pas de chatId dans la réponse"
          // );
          // 🔥 AJOUT : Recharger pour récupérer les données fraîches
          loadNotifications();
        }
      } else {
        throw new Error(
          response.data.message || "Erreur lors de l'acceptation"
        );
      }
    } catch (error: any) {
      // console.error("❌ Erreur acceptation signal:", error);
      const errorMessage =
        error.response?.data?.message || "Impossible d'accepter le signal";
      Alert.alert("Erreur", errorMessage);

      loadNotifications();
    } finally {
      setProcessingSignal(null);
    }
  };
   const handleDeleteSignal = async (signalId: string): Promise<void> => {
    Alert.alert(
      'Supprimer',
      'Supprimer cet signal ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async (): Promise<void> => {
            try {
              // 🔥 TEMPORAIRE: Suppression locale en attendant l'API
              // setNotifications(prev => prev.filter(notif => notif._id !== signalId));

              // 🔥 TODO: Décommenter quand l'API deleteSignal sera disponible
              await signalAPI.delete(signalId);
                  loadNotifications()
              // Alert.alert('Supprimé', 'Notification supprimée');
            } catch (error) {
              // console.error('Erreur suppression:', error);
              Alert.alert('Erreur', 'Impossible de supprimer');
            }
          }
        }
      ]
    );
  };

  const handleDeclineSignal = async (signalId: string): Promise<void> => {
    try {
      setProcessingSignal(signalId);
      console.log("🔄 Refus du signal:", signalId);

      const response = await signalAPI.respond(signalId, "ignored");
      console.log("✅ Réponse refus COMPLÈTE:", response.data);

      // Extraction correcte du chatId selon la structure réelle
      const responseData = response.data.data;

      console.log("📊 Structure complète de data:", responseData);

      if (response.data.success) {
        // 🔥 CORRECTION : Mise à jour avec la bonne structure
        setNotifications((prev) =>
          prev.map((notif) =>
            notif._id === signalId
              ? {
                  ...notif,
                  status: "ignored" as const,
                  isNew: false,
                }
              : notif
          )
        );


        // Recharger pour synchronisation
        setTimeout(async () => { 
          await loadNotifications(); // Recharger les données fraîches
        
        }, 100);

        // Navigation vers le chat si chatId disponible
      
      } else {
        throw new Error(
          response.data.message || "Erreur lors de refus"
        );
      }
    } catch (error: any) {
      // console.error("❌ Erreur acceptation signal:", error);
      const errorMessage =
        error.response?.data?.message || "Impossible de refuser le signal";
      Alert.alert("Erreur", errorMessage);

      loadNotifications();
    } finally {
      setProcessingSignal(null);
    }
  };

  const markAsSeen = (signalId: string) => {
    setNotifications((prev) =>
      prev.map((notif) =>
        notif._id === signalId ? { ...notif, isNew: false } : notif
      )
    );
  };

  const navigateToChat = (chatId: string | undefined): void => {
    if (chatId) {
      console.log("💬 Navigation vers chat:", chatId);
      router.navigate({
        pathname: "/(main)/chat/[id]",
        params: { id: chatId },
      });
    }
  };

  const navigateToRadar = (): void => {
    router.navigate("/(main)/radar" as any);
  };

  const handleRefresh = (): void => {
    setRefreshing(true);
    loadNotifications();
  };

  const getStatusColor = (status: Signal["status"]): string => {
    switch (status) {
      case "pending":
        return "#FFA500";
      case "accepted":
        return "#4CAF50";
      case "ignored":
        return "#F44336";
      case "expired":
        return "#666";
      default:
        return "#666";
    }
  };

  const getStatusText = (status: Signal["status"]): string => {
    switch (status) {
      case "pending":
        return "En attente";
      case "accepted":
        return "Accepté";
      case "ignored":
        return "Refusé";
      case "expired":
        return "Expiré";
      default:
        return "Inconnu";
    }
  };

  const renderNotificationItem = ({ item }: { item: NotificationItem }) => {
    const isPending = item.status === "pending";
    const isProcessing = processingSignal === item._id;
  const hasChat = !!item.chatId;

  console.log("📋 Rendu notification:", {
    id: item._id,
    status: item.status,
    chatId: item.chatId,
    hasChat,
    isPending,
  });
    return (
      <View
        style={[
          styles.notificationCard,
          item.isNew && styles.newNotification,
          !isPending && styles.processedNotification,
        ]}
      >
        <View style={styles.notificationHeader}>
          <TouchableOpacity
            style={styles.userInfo}
            onPress={() => markAsSeen(item._id)}
          >
            {item.fromUserId.profilePicture ?
                    ( <Image
                        source={{ uri: item.fromUserId.profilePicture }}
                        style={styles.image}
                      />)
                      :(
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {item.fromUserId.username?.charAt(0)?.toUpperCase() || "?"}
              </Text>
            </View>
                      )
            }

            <View style={styles.userDetails}>
              <Text style={styles.username}>
                {item.fromUserId.username || "Utilisateur inconnu"}
              </Text>
              <Text style={styles.timestamp}>
                {new Date(item.createdAt).toLocaleDateString("fr-FR", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.statusContainer}>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(item.status) },
              ]}
            >
              <Text style={styles.statusText}>
                {getStatusText(item.status)}
              </Text>
            </View>
            {item.isNew && <View style={styles.newIndicator} />}
          </View>
        </View>
   {item.message && (
          <Text style={styles.messageText}>{item.message}</Text>
        )} 
        {item.commonInterests && item.commonInterests.length > 0 && (
          <View style={styles.interestsContainer}>
            <Text style={styles.interestsTitle}>Intérêts communs:</Text>
            <View style={styles.interestsList}>
              {item.commonInterests.map((interest, index) => (
                <View key={index} style={styles.interestTag}>
                  <Text style={styles.interestText}>{interest}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={styles.actionsContainer}>
          {isPending ? (
            <>
              <TouchableOpacity
                style={[styles.actionButton, styles.acceptButton]}
                onPress={() => handleAcceptSignal(item._id)}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.actionButtonText}>✓ Accepter</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionButton, styles.declineButton]}
                onPress={() => handleDeclineSignal(item._id)}
                disabled={isProcessing}
              > {isProcessing ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                <Text style={styles.actionButtonText}>✗ Refuser</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              {item.status === "accepted" && item.chatId && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.chatButton]}
                  onPress={() => navigateToChat(item.chatId)}
                >
                  <Text style={styles.actionButtonText}>💬 Ouvrir le chat</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={() => handleDeleteSignal(item._id)}
              >
                <Text style={styles.actionButtonText}>🗑️ Supprimer</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {item.status === "pending" && item.expiresAt && (
          <Text style={styles.expiryText}>
            ⏰ Expire {new Date(item.expiresAt).toLocaleDateString("fr-FR")}
          </Text>
        )}
      </View>
    );
  };

  const renderEmptyState = (): React.JSX.Element => (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateEmoji}>🔔</Text>
      <Text style={styles.emptyStateTitle}>Aucune notification</Text>
      <Text style={styles.emptyStateText}>
        Les signaux que vous recevez apparaîtront ici
      </Text>
      <TouchableOpacity style={styles.exploreButton} onPress={navigateToRadar}>
        <Text style={styles.exploreButtonText}>Explorer le radar</Text>
      </TouchableOpacity>
    </View>
  );
// 
  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007bff" />
        <Text style={styles.loadingText}>Chargement des notifications...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Sigaux</Text>
        <View style={styles.headerStats}>
          <Text style={styles.statsText}>
            {notifications.filter((n) => n.status === "pending").length} en
            attente
          </Text>
          <View
            style={[
              styles.connectionIndicator,
              isConnected ? styles.connected : styles.disconnected,
            ]}
          >
            <Text style={styles.connectionText}>
              {isConnected ? "🟢" : "🔴"}
            </Text>
          </View>
        </View>
      </View>

 
      <FlatList
        data={notifications}
        renderItem={renderNotificationItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={["#007bff"]}
          />
        }
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
        extraData={notifications} // 🔥 CORRECTION : Forcer le re-render quand notifications change
      />
   <View style={styles.refraiche}>
       <TouchableOpacity style={styles.reButton} onPress={loadNotifications}>
        <Text style={styles.reText} >Relead</Text>
      </TouchableOpacity>
    </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  reButton:{
    width:"20%",
    height:40,
    textAlign:"center"
    ,bottom:0,
    padding:10,
    borderRadius:10,
    backgroundColor:"#0981f1ff"
  },
  reText:{
    color:"#fff",
    fontWeight:"bold"
  },
  refraiche:{
    bottom:0,
height:60,
    alignItems:"center",
    justifyContent:"center",

width:"100%",
// backgroundColor:"#f1efebff"
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#666",
  },
  header: {
    backgroundColor: "#fff",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
  },
   image: {
    height: 58,
    width: 58,
    borderRadius: 30,
    marginRight:10,
  },
  messageText:{

  },
  headerStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  statsText: {
    fontSize: 14,
    color: "#666",
  },
  deleteButton: {
    backgroundColor: '#666',
  },
  connectionIndicator: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  connected: {
    backgroundColor: "#4CAF50",
  },
  disconnected: {
    backgroundColor: "#F44336",
  },
  connectionText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  notificationCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  newNotification: {
    borderLeftWidth: 4,
    borderLeftColor: "#007bff",
  },
  processedNotification: {
    opacity: 0.8,
  },
  notificationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  userInfo: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#007bff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  userDetails: {
    flex: 1,
  },
  username: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  timestamp: {
    fontSize: 12,
    color: "#666",
    marginTop: 2,
  },
  statusContainer: {
    alignItems: "flex-end",
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
  },
  newIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#007bff",
    marginTop: 4,
  },
  interestsContainer: {
    marginBottom: 12,
    paddingLeft: 52,
  },
  interestsTitle: {
    fontSize: 12,
    color: "#666",
    marginBottom: 4,
    fontWeight: "500",
  },
  interestsList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  interestTag: {
    backgroundColor: "#e3f2fd",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  interestText: {
    fontSize: 10,
    color: "#1976d2",
    fontWeight: "500",
  },
  actionsContainer: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
  },
  actionButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 100,
    alignItems: "center",
  },
  acceptButton: {
    backgroundColor: "#4CAF50",
  },
  declineButton: {
    backgroundColor: "#F44336",
  },
  chatButton: {
    backgroundColor: "#007bff",
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "bold",
  },
  expiryText: {
    fontSize: 11,
    color: "#FF9800",
    marginTop: 8,
    fontStyle: "italic",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyStateEmoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 16,
    color: "#666",
    textAlign: "center",
    lineHeight: 22,
  },
  exploreButton: {
    backgroundColor: "#007bff",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  exploreButtonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
});

export default NotificationsScreen;
