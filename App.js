import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  FlatList,
  AppState,
  ToastAndroid,
  Platform,
  Alert,
  Dimensions,
  Animated,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

export default function App() {
  // State management
  const [catName, setCatName] = useState('');
  const [tempCatName, setTempCatName] = useState('');
  const [showNameModal, setShowNameModal] = useState(false);
  const [showGrowthModal, setShowGrowthModal] = useState(false);
  const [timer, setTimer] = useState(1200); // 20 minutes in seconds
  const [customMinutes, setCustomMinutes] = useState('20');
  const [isFocusing, setIsFocusing] = useState(false);
  const [remainingTime, setRemainingTime] = useState(0);
  const [focusHistory, setFocusHistory] = useState([]);
  const [streak, setStreak] = useState(0);
  const [catAngry, setCatAngry] = useState(false);
  
  const intervalRef = useRef(null);
  const appState = useRef(AppState.currentState);
  const shakeAnimation = useRef(new Animated.Value(0)).current;

  // Load data on mount
  useEffect(() => {
    loadData();
    
    // App state listener
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      subscription.remove();
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  // Handle app state changes (when user exits app)
  const handleAppStateChange = (nextAppState) => {
    if (
      appState.current.match(/active/) &&
      nextAppState.match(/inactive|background/) &&
      isFocusing
    ) {
      // User exited during focus - cat gets angry!
      handleCatAngry();
    }
    appState.current = nextAppState;
  };

  // Cat gets angry animation and reset
  const handleCatAngry = () => {
    setCatAngry(true);
    setIsFocusing(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    
    // Shake animation
    Animated.sequence([
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnimation, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();

    setTimeout(() => {
      setCatAngry(false);
      setRemainingTime(0);
    }, 2000);
  };

  // Load saved data
  const loadData = async () => {
    try {
      const savedName = await AsyncStorage.getItem('catName');
      const savedHistory = await AsyncStorage.getItem('focusHistory');
      const savedStreak = await AsyncStorage.getItem('streak');
      
      if (savedName) {
        setCatName(savedName);
      } else {
        setShowNameModal(true);
      }
      
      if (savedHistory) {
        setFocusHistory(JSON.parse(savedHistory));
      }
      
      if (savedStreak) {
        setStreak(parseInt(savedStreak));
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  // Save cat name
  const saveCatName = async () => {
    if (tempCatName.trim()) {
      await AsyncStorage.setItem('catName', tempCatName.trim());
      setCatName(tempCatName.trim());
      setShowNameModal(false);
    }
  };

  // Timer countdown
  useEffect(() => {
    if (isFocusing && remainingTime > 0) {
      intervalRef.current = setInterval(() => {
        setRemainingTime((prev) => {
          if (prev <= 1) {
            completeFocus();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isFocusing, remainingTime]);

  // Complete focus session
  const completeFocus = async () => {
    setIsFocusing(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    
    // Add to history
    const newSession = {
      date: new Date().toISOString(),
      duration: timer,
      completed: true,
    };
    
    const updatedHistory = [newSession, ...focusHistory];
    setFocusHistory(updatedHistory);
    await AsyncStorage.setItem('focusHistory', JSON.stringify(updatedHistory));
    
    // Update streak
    const newStreak = streak + 1;
    setStreak(newStreak);
    await AsyncStorage.setItem('streak', newStreak.toString());
    
    showToast('🎉 Focus completed! Well done!');
  };

  // Start focus
  const startFocus = () => {
    setRemainingTime(timer);
    setIsFocusing(true);
    setCatAngry(false);
  };

  // Stop focus
  const stopFocus = () => {
    setIsFocusing(false);
    setRemainingTime(0);
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  // Format time display
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Format date for history
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString();
  };

  // Show toast message
  const showToast = (message) => {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, ToastAndroid.SHORT);
    } else {
      Alert.alert('', message);
    }
  };

  // Set timer minutes
  const setTimerMinutes = () => {
    const mins = parseInt(customMinutes);
    if (mins > 0 && mins <= 180) {
      setTimer(mins * 60);
    }
  };

  return (
    <View style={styles.container}>
      {/* Cartoonish Background */}
      <View style={styles.background}>
        <View style={[styles.cloud, { top: 50, left: 30 }]} />
        <View style={[styles.cloud, { top: 100, right: 40 }]} />
        <View style={[styles.cloud, { bottom: 150, left: 50 }]} />
        <View style={styles.sun} />
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Cat waiting message */}
        <Animated.View 
          style={[
            styles.catContainer,
            { transform: [{ translateX: shakeAnimation }] }
          ]}
        >
          <Text style={styles.catEmoji}>{catAngry ? '😾' : '😺'}</Text>
          <View style={styles.messageBox}>
            <Text style={styles.messageText}>
              {catAngry 
                ? `${catName} is angry! You left! 😾` 
                : isFocusing 
                ? `${catName} is watching...`
                : `${catName} is waiting...`}
            </Text>
          </View>
        </Animated.View>

        {/* Timer Display */}
        <View style={styles.timerContainer}>
          {!isFocusing ? (
            <View style={styles.timerInputContainer}>
              <TextInput
                style={styles.timerInput}
                value={customMinutes}
                onChangeText={setCustomMinutes}
                keyboardType="number-pad"
                maxLength={3}
                onBlur={setTimerMinutes}
              />
              <Text style={styles.minutesText}>min</Text>
            </View>
          ) : (
            <Text style={styles.timerDisplay}>
              {formatTime(remainingTime)}
            </Text>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          {!isFocusing ? (
            <TouchableOpacity 
              style={styles.startButton}
              onPress={startFocus}
            >
              <Text style={styles.startButtonText}>Start Focus</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity 
              style={styles.stopButton}
              onPress={stopFocus}
            >
              <Text style={styles.stopButtonText}>Stop Focus</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Bottom Navigation */}
        <View style={styles.bottomNav}>
          <TouchableOpacity 
            style={styles.navButton}
            onPress={() => setShowGrowthModal(true)}
          >
            <Text style={styles.navIcon}>🌱</Text>
            <Text style={styles.navText}>Growth</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.navButton}
            onPress={() => showToast('🎨 Gallery coming soon!')}
          >
            <Text style={styles.navIcon}>🎨</Text>
            <Text style={styles.navText}>Gallery</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.navButton}
            onPress={() => showToast(`🔥 Current streak: ${streak} days!`)}
          >
            <Text style={styles.navIcon}>🔥</Text>
            <Text style={styles.navText}>{streak}</Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>created with 🩷 by Rajat</Text>
      </View>

      {/* Cat Name Modal */}
      <Modal
        visible={showNameModal}
        transparent={true}
        animationType="fade"
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>🐱 Name Your Cat</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Enter cat name..."
              value={tempCatName}
              onChangeText={setTempCatName}
              autoFocus
            />
            <TouchableOpacity 
              style={styles.modalButton}
              onPress={saveCatName}
            >
              <Text style={styles.modalButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Growth History Modal */}
      <Modal
        visible={showGrowthModal}
        transparent={true}
        animationType="slide"
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.growthModal]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>🌱 Focus History</Text>
              <TouchableOpacity onPress={() => setShowGrowthModal(false)}>
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>
            
            {focusHistory.length === 0 ? (
              <Text style={styles.emptyText}>No focus sessions yet. Start one!</Text>
            ) : (
              <FlatList
                data={focusHistory}
                keyExtractor={(item, index) => index.toString()}
                renderItem={({ item }) => (
                  <View style={styles.historyItem}>
                    <Text style={styles.historyDate}>{formatDate(item.date)}</Text>
                    <Text style={styles.historyDuration}>
                      {Math.floor(item.duration / 60)} minutes ✓
                    </Text>
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFE5D9',
  },
  background: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  cloud: {
    position: 'absolute',
    width: 80,
    height: 50,
    backgroundColor: '#FFF',
    borderRadius: 50,
    opacity: 0.7,
  },
  sun: {
    position: 'absolute',
    top: 40,
    right: 30,
    width: 60,
    height: 60,
    backgroundColor: '#FFD93D',
    borderRadius: 30,
    opacity: 0.8,
  },
  content: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  catContainer: {
    alignItems: 'center',
    marginBottom: 40,
  },
  catEmoji: {
    fontSize: 80,
    marginBottom: 20,
  },
  messageBox: {
    backgroundColor: '#FFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  messageText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  timerContainer: {
    marginBottom: 40,
    alignItems: 'center',
  },
  timerInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  timerInput: {
    fontSize: 72,
    fontWeight: 'bold',
    color: '#333',
    textAlign: 'center',
    minWidth: 120,
    borderBottomWidth: 2,
    borderBottomColor: '#DDD',
  },
  minutesText: {
    fontSize: 24,
    color: '#666',
    marginLeft: 10,
  },
  timerDisplay: {
    fontSize: 72,
    fontWeight: 'bold',
    color: '#333',
  },
  actionButtons: {
    marginBottom: 40,
  },
  startButton: {
    backgroundColor: '#8B7355',
    paddingHorizontal: 60,
    paddingVertical: 18,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
  },
  startButtonText: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  stopButton: {
    backgroundColor: '#D9534F',
    paddingHorizontal: 60,
    paddingVertical: 18,
    borderRadius: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
  },
  stopButtonText: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: 'bold',
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 'auto',
    marginBottom: 20,
  },
  navButton: {
    backgroundColor: '#FFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    alignItems: 'center',
    minWidth: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  navIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  navText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  footer: {
    fontSize: 14,
    color: '#999',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 30,
    width: '85%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 10,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#DDD',
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    marginBottom: 20,
  },
  modalButton: {
    backgroundColor: '#8B7355',
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  growthModal: {
    height: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  closeButton: {
    fontSize: 30,
    color: '#666',
    fontWeight: 'bold',
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 16,
    marginTop: 40,
  },
  historyItem: {
    backgroundColor: '#F5F5F5',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
  },
  historyDate: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  historyDuration: {
    fontSize: 16,
    color: '#333',
    fontWeight: '600',
  },
});
