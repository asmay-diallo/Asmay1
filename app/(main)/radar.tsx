

//---------------------------------------

import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { CameraView, CameraType, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { radarAPI, signalAPI } from "../../services/api";
import ARRadarView from "../../components/ARRadarView";
import { useAuth } from "../../hooks/useAuth";
import { useSocket } from "../../hooks/useSocket";
import { useRouter } from "expo-router";

interface NearbyUser {
  _id: string;
  username: string;
  interest_count: number;
  distance: number;
  bearing: number;
  profilePicture?: string;
  toSessionId: string;
}

interface UserLocation {
  lat: number;
  lon: number;
  accuracy: number;
  timestamp: number;
}

// ✅ OPTIONS DE DISTANCE DISPONIBLES
const DISTANCE_OPTIONS = [
  { value: 1000, label: "1km", emoji: "🚶" },
  { value: 2000, label: "2km", emoji: "🚴" },
  { value: 5000, label: "5km", emoji: "🚗" },
  { value: 10000, label: "10km", emoji: "🚘" },
];

const RadarScreen: React.FC = () => {
  const [permission, requestPermission] = useCameraPermissions();
  const [nearbyUsers, setNearbyUsers] = useState<NearbyUser[]>([]);
  const [isVisible, setIsVisible] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingSignal, setIsSendingSignal] = useState<string | null>(null);
  const [currentLocation, setCurrentLocation] = useState<UserLocation | null>(
    null
  );
  const [selectedDistance, setSelectedDistance] = useState(5000); // 5km par défaut
  const { user } = useAuth();
  const { socket, isConnected, onlineUsers, sendSignal } = useSocket();

  useEffect(() => {
    if (permission && !permission.granted ) {
      requestPermission();
    } else if (permission?.granted ) {
      startLocationTracking();
      // fetchNearbyUsers(currentLocation.lat,currentLocation.lon)
      // loadSimulatedUsers();
      if (isConnected) {
        console.log("✅ Prêt à recevoir des signaux en temps réel!");
      }
    }
  }, [permission, isConnected]);

  const startLocationTracking = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission requise",
          "La localisation est nécessaire pour le radar"
        );
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });

      console.log("📍 COORDONNÉES GPS:", {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy,
      });

      const newLocation: UserLocation = {
        lat: location.coords.latitude,
        lon: location.coords.longitude,
        accuracy: location.coords.accuracy || 0,
        timestamp: location.timestamp,
      };

      setCurrentLocation(newLocation);

      fetchNearbyUsers(newLocation.lat, newLocation.lon);

      await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Highest,
          timeInterval: 10000,
          distanceInterval: 0.5,
          mayShowUserSettingsDialog: true,
        },
        async (location) => {
          const updatedLocation: UserLocation = {
            lat: location.coords.latitude,
            lon: location.coords.longitude,
            accuracy: location.coords.accuracy || 0,
            timestamp: location.timestamp,
          };

          setCurrentLocation(updatedLocation);

          if (isVisible) {
            fetchNearbyUsers(updatedLocation.lat, updatedLocation.lon);
          }
        }
      );
    } catch (error) {
      console.error("Error starting location tracking:", error);
    }
  };

  console.log(`La précision est : ${currentLocation?.accuracy}`);

  const fetchNearbyUsers = async (lat: number, lon: number) => {
    if (!isVisible) return;

    const currentLat = lat || currentLocation?.lat;
    const currentLon = lon || currentLocation?.lon;

    if (!currentLat || !currentLon) {
      // console.log("❌ Position non disponible pour la recherche");
      return;
    }

    try {
      setIsLoading(true);
      // console.log(`📍 Recherche dans un rayon de ${selectedDistance / 1000}km`);

      const response = await radarAPI.getNearbyUsers(
        lat,
        lon,
        selectedDistance
      );
      // console.log("📡 Réponse API:", response.data);

      if (response.data.success && response.data.data) {
        const usersFromAPI = response.data.data.users || [];


        setNearbyUsers(usersFromAPI);
        console.log(`✅ ${usersFromAPI.length} utilisateurs chargés`);
      } else {
        console.warn("❌ API returned success: false", response.data.message);
      }
    } catch (error: any) {
      // console.error("❌ Error fetching nearby users:", error);

      if (error.response?.status === 404) {
        console.log("🔧 Endpoint non trouvé, utilisation des données simulées");
        // loadSimulatedUsers();
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDistanceChange = async (distance: number) => {
    setSelectedDistance(distance);
    console.log(` Distance changée: ${distance / 1000}km`);

    // Relancer la recherche immédiatement
    if (currentLocation) {
      await fetchNearbyUsers(currentLocation.lat, currentLocation.lon);
    }
  };

  const loadSimulatedUsers = () => {
    const mockUsers: NearbyUser[] = [
      {
        _id: "2",
        username: "MarieCurie",
        interest_count: 5,
        distance: 25,
        bearing: 120,
        toSessionId: "session_2",
      },
      {
        _id: "3",
        username: "PierreMartin",
        interest_count: 2,
        distance: 80,
        bearing: 270,
        toSessionId: "session_3",
      },
    ];
    setNearbyUsers(mockUsers);
  };

  const handleSendSignal = async (userId: string) => {
    try {
      const targetUser = nearbyUsers.find((user) => user._id === userId);
      if (!targetUser) {
        Alert.alert("Erreur", "Utilisateur non trouvé");
        return;
      }

      Alert.alert(
        "Envoyer un signal",
        `Voulez-vous envoyer un signal à ${targetUser.username} distant de ${targetUser.distance}m ?`,
        [
          { text: "Non", style: "cancel" },
          {
            text: "Oui",
            onPress: async () => {
              try {
                setIsSendingSignal(userId);

                console.log("📤 Envoi signal à:", targetUser._id);

                if (socket && isConnected) {
                  try {
                    const result = await sendSignal(
                      targetUser._id,
                      `Salut ! Je suis ${user?.username} - Distance: ${targetUser.distance}m`
                    );

                    
                    console.log("✅ Signal envoyé via Socket:", result);

                    Alert.alert(
                      "Bravo 🎉 !",
                      result.delivered
                        ? `✅ ${targetUser.username} a réçu votre signal ! Attendez sa réponse !`
                        : `Signal enregistré pour ${targetUser.username}, mais hors ligne`
                    );

                    // Retirer l'utilisateur de la liste après envoi réussi
                    setNearbyUsers((prev) =>
                      prev.filter((user) => user._id !== userId)
                    );
                  } catch (socketError) {
                 
                    // Fallback vers l'API REST
                    await sendSignalViaAPI(targetUser);
                  }
                } else {
                  // Socket non disponible, utiliser directement l'API
                  console.log("🔌 Socket non disponible, utilisation API REST");
                  await sendSignalViaAPI(targetUser);
                }
              } catch (error: any) {
                Alert.alert(
                  "Erreur",
                  error.message || "Impossible d'envoyer le signal"
                );
              } finally {
                setIsSendingSignal(null);
              }
            },
          },
        ]
      );
    } catch (error) {
      // console.error("Error in handleSendSignal:", error);
      Alert.alert("Erreur", "Une erreur est survenue");
      setIsSendingSignal(null);
    }
  };
  const sendSignalViaAPI = async (targetUser: NearbyUser) => {
    try {
      // Utiliser votre API existante
      const response = await signalAPI.send(targetUser.toSessionId);

      if (response.data.success) {
        console.log(
          " Signal envoyé via API REST - ChatId:",
          response.data.data.chatId
        );

        // Retirer l'utilisateur de la liste
        setNearbyUsers((prev) =>
          prev.filter((user) => user._id !== targetUser._id)
        );

        return response.data.data.chatId; // ← Retourner le chatId si besoin
      } else {
        // throw new Error(response.data.message || "Erreur API");
        console.log("")
      }
    } catch (apiError: any) {

      // Afficher un message d'erreur plus précis
        Alert.alert('Désolé',`${apiError.response?.data?.message}`)
        // console.log(errorMessage)
      // throw new Error(errorMessage);
    }
  };


  const refreshUsers = async () => {
    if (currentLocation) {
      await fetchNearbyUsers(currentLocation.lat, currentLocation.lon);
    }
  };

  const toggleVisibility = async () => {
    const newVisibility = !isVisible;
    setIsVisible(newVisibility);

    if (newVisibility && currentLocation) {
      await fetchNearbyUsers(currentLocation.lat, currentLocation.lon);
    }
  };

  //  COMPOSANT SÉLECTEUR DE DISTANCE
  const DistanceSelector = () => (
    <View style={styles.distanceSelector}>
      <Text style={styles.distanceTitle}>Rayon de recherche :</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.distanceScrollView}
      >
        <View style={styles.distanceButtons}>
          {DISTANCE_OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.distanceButton,
                selectedDistance === option.value &&
                  styles.distanceButtonActive,
              ]}
              onPress={() => handleDistanceChange(option.value)}
            >
              <Text
                style={[
                  styles.distanceEmoji,
                  selectedDistance === option.value &&
                    styles.distanceEmojiActive,
                ]}
              >
                {option.emoji}
              </Text>
              <Text
                style={[
                  styles.distanceLabel,
                  selectedDistance === option.value &&
                    styles.distanceLabelActive,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  );

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#007bff" />
        <Text style={styles.loadingText}>Vérification des permissions...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Permissions requises</Text>
        <Text style={styles.errorSubtext}>
          Cette application a besoin de l'accès à la caméra et à la localisation
          pour fonctionner.
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={requestPermission}
        >
          <Text style={styles.retryButtonText}>Autoriser la caméra</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color="#fff" />
        
        </View>
      )}

        <View style={styles.cameraOverlay}>
          <ARRadarView
            users={nearbyUsers}
            onUserPress={handleSendSignal}
            isSendingSignal={isSendingSignal}
            currentLocation={currentLocation || { lat: 0, lon: 0 }}
          />
        </View>

      {/* ✅ SÉLECTEUR DE DISTANCE EN HAUT */}
      <DistanceSelector />
      {/* Indicateur de connexion Socket.io */}
      <View
        style={[
          styles.connectionIndicator,
          isConnected ? styles.connected : styles.disconnected,
        ]}
      >
        <Text style={styles.connectionText}>
          {isConnected ? "🔴 En ligne" : "⚫ Hors ligne"}
        </Text>
      </View>
      {/* Contrôles */}
      <View style={styles.controls}>
    

        <TouchableOpacity style={styles.controlButton} onPress={refreshUsers}>
          <Text style={styles.controlButtonText}>🔍</Text>
        </TouchableOpacity>
      </View>
      {/* 
      {/* Informations de statut */}
      <View style={styles.statusBar}>
   

        {/* ✅ INDICATEUR DE DISTANCE ACTIVE */}
        <Text style={styles.distanceIndicator}>
          📍 Rayon: {selectedDistance / 1000}km
        </Text>

        {currentLocation && (
          <Text>
            {currentLocation.accuracy <= 20 ? (
              <Text style={styles.statusText}>
                🟢 Précision Excellente: {Math.round(currentLocation.accuracy)}m
              </Text>
            ) : currentLocation.accuracy <= 50 ? (
              <Text style={styles.statusText}>
                🟡 Précision Moyenne: {Math.round(currentLocation.accuracy)}m
              </Text>
            ) : (
              <Text style={styles.statusText}>
                🔴 Précision Faible: {Math.round(currentLocation.accuracy)}m
              </Text>
            )}
          </Text>
        )}

       
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 20,
  },
  loadingText: {
    marginTop: 20,
    fontSize: 16,
    color: "#666",
    textAlign: "center",
  },
  errorText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#dc3545",
    marginBottom: 10,
    textAlign: "center",
  },
  errorSubtext: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: "#007bff",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  connectionIndicator: {
    position: "absolute",
    top: 10,
    left: 16,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 15,
    zIndex: 1000,
  },
  connected: {
    backgroundColor: "rgba(76, 175, 80, 0.9)",
  },
  disconnected: {
    backgroundColor: "rgba(244, 67, 54, 0.9)",
  },
  connectionText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "bold",
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    left: 300,
    right: 0,
    bottom: 560,
    backgroundColor: "transparent",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000,
  },
  loadingOverlayText: {
    color: "#fff",
    marginTop: 10,
    fontSize: 16,
  },
  camera: {
    flex: 1,
    paddingTop: 120,
    // paddingBottom: 80,
  },
  cameraOverlay: {
    flex: 1,
    padding: 20,
     paddingBottom: 80,

    backgroundColor: "transparent",
  },

  // ✅ NOUVEAUX STYLES POUR LE SÉLECTEUR DE DISTANCE
  distanceSelector: {
    position: "absolute",
    top: 3,
    left: 10,
    right: 10,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    borderRadius: 12,
    borderColor: "#b45a11ff",
    borderWidth: 2,
    padding: 10,
    zIndex: 100,
  },
  distanceTitle: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "600",
    marginBottom: 8,
    textAlign: "center",
  },
  distanceScrollView: {
    flexGrow: 0,
  },
  distanceButtons: {
    flexDirection: "row",
    gap: 8,
  },
  distanceButton: {
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 20,
    alignItems: "center",
    minWidth: 60,
    borderWidth: 2,
    borderColor: "rgba(241, 119, 20, 0.3)",
  },
  distanceButtonActive: {
    backgroundColor: "#007bff",
    borderColor: "#007bff",
  },
  distanceEmoji: {
    fontSize: 16,
    marginBottom: 2,
  },
  distanceEmojiActive: {
    // Même style pour l'emoji actif
  },
  distanceLabel: {
    color: "#fff",
    fontSize: 8,
    fontWeight: "500",
  },
  distanceLabelActive: {
    color: "#fff",
    fontWeight: "bold",
  },
  distanceIndicator: {
    color: "#fff",
    fontSize: 12,
    backgroundColor: "rgba(0, 123, 255, 0.8)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 3,
    fontWeight: "600",
  },

  // Styles existants
  controls: {
    position: "absolute",
    top: 140,
    right: 10,
    flexDirection: "column",
    gap: 10,
  },
  controlButton: {
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    padding: 3,
    borderRadius: 50,
    alignItems: "center",
    minWidth: 30,
    borderWidth: 3,
    borderColor: "#fff",
  },
  controlButtonActive: {
    backgroundColor: "rgba(91, 92, 90, 0.92)",
  },
  controlButtonText: {
    fontSize: 25,
    color: "#fff",
  },
  controlButtonLabel: {
    fontSize: 10,
    color: "#fff",
    marginTop: 0,
    fontWeight: "bold",
  },
  statusBar: {
    position: "absolute",
    bottom: 7,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  statusText: {
    color: "#fff",
    fontSize: 12,
    padding: 4,
    borderRadius: 12,
    marginBottom: 2,
  },
  sendingSignalText: {
    backgroundColor: "rgba(255, 193, 7, 0.8)",
    color: "#000",
  },
});

export default RadarScreen;
