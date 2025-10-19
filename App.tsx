import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  createAgoraRtcEngine,
  IRtcEngine,
  ChannelProfileType,
  ClientRoleType,
  RtcSurfaceView,
  RtcConnection,
} from 'react-native-agora';

// ============== CONFIGURATION ==============
// Get your free App ID from https://console.agora.io/
const AGORA_APP_ID = '74224960d57a482e833d401ddc97963e'; // Replace with your Agora App ID
const CHANNEL_NAME = 'test-channel'; // Same channel name for all users
const TOKEN = ''; // Leave empty for testing (works for 24hrs), use token server for production

// ============== COMPONENT ==============
export default function App() {
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [remoteUid, setRemoteUid] = useState<number>(0);
  const [logOpen, setLogOpen] = useState(true);
  const [logs, setLogs] = useState<string[]>([]);
  
  const engineRef = useRef<IRtcEngine | null>(null);

  // Add log message
  const addLog = (msg: string) => {
    const timestamp = new Date().toISOString().split('T')[1].replace('Z', '');
    const logLine = `[${timestamp}] ${msg}`;
    console.log(logLine);
    setLogs(prev => [...prev.slice(-50), logLine]); // Keep last 50 logs
  };

  // Request permissions on Android
  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.CAMERA,
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
        ]);
        
        if (
          granted['android.permission.CAMERA'] === PermissionsAndroid.RESULTS.GRANTED &&
          granted['android.permission.RECORD_AUDIO'] === PermissionsAndroid.RESULTS.GRANTED
        ) {
          addLog('Permissions granted');
          return true;
        } else {
          addLog('Permissions denied');
          Alert.alert('Permissions Required', 'Camera and microphone permissions are required.');
          return false;
        }
      } catch (err) {
        addLog(`Permission error: ${err}`);
        return false;
      }
    }
    return true;
  };

  // Initialize Agora engine
  useEffect(() => {
    if (AGORA_APP_ID !== '74224960d57a482e833d401ddc97963e') {
      addLog('❌ ERROR: Set your Agora App ID first!');
      Alert.alert(
        'Setup Required',
        'Please get a free Agora App ID from console.agora.io and update App.tsx'
      );
      return;
    }

    const initEngine = async () => {
      try {
        addLog('Initializing Agora engine...');
        const engine = createAgoraRtcEngine();
        
        // Initialize the engine
        await engine.initialize({
          appId: AGORA_APP_ID,
          channelProfile: ChannelProfileType.ChannelProfileCommunication,
        });

        // Enable video module
        await engine.enableVideo();
        await engine.startPreview();
        
        engineRef.current = engine;
        addLog('✓ Agora engine initialized');

        // Register event handlers
        engine.registerEventHandler({
          onJoinChannelSuccess: (connection: RtcConnection, elapsed: number) => {
            addLog(`✓ Joined channel: ${connection.channelId}`);
            setJoined(true);
            setJoining(false);
          },
          onUserJoined: (connection: RtcConnection, uid: number, elapsed: number) => {
            addLog(`✓ Remote user ${uid} joined`);
            setRemoteUid(uid);
          },
          onUserOffline: (connection: RtcConnection, uid: number, reason: number) => {
            addLog(`Remote user ${uid} left (reason: ${reason})`);
            if (uid === remoteUid) {
              setRemoteUid(0);
            }
          },
          onError: (err: number, msg: string) => {
            addLog(`❌ Error ${err}: ${msg}`);
          },
        });
      } catch (error) {
        addLog(`❌ Init error: ${error}`);
        Alert.alert('Initialization Error', String(error));
      }
    };

    initEngine();

    // Cleanup on unmount
    return () => {
      if (engineRef.current) {
        addLog('Cleaning up engine...');
        engineRef.current.leaveChannel();
        engineRef.current.release();
        engineRef.current = null;
      }
    };
  }, []); // Empty dependency array - run once on mount

  const joinChannel = async () => {
    if (!engineRef.current) {
      Alert.alert('Error', 'Engine not initialized');
      return;
    }

    // Request permissions first
    const hasPermissions = await requestPermissions();
    if (!hasPermissions) return;

    setJoining(true);
    addLog(`Joining channel: ${CHANNEL_NAME}...`);

    try {
      await engineRef.current.joinChannel(TOKEN, CHANNEL_NAME, 0, {
        clientRoleType: ClientRoleType.ClientRoleBroadcaster,
      });
    } catch (error) {
      addLog(`❌ Join failed: ${error}`);
      Alert.alert('Join Failed', String(error));
      setJoining(false);
    }
  };

  const leaveChannel = async () => {
    if (!engineRef.current) return;

    addLog('Leaving channel...');
    try {
      await engineRef.current.leaveChannel();
      setJoined(false);
      setRemoteUid(0);
      addLog('✓ Left channel');
    } catch (error) {
      addLog(`❌ Leave error: ${error}`);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {!joined ? (
        <View style={styles.lobbyContainer}>
          <Text style={styles.title}>Buqni Video Call</Text>
          <Text style={styles.subtitle}>Channel: {CHANNEL_NAME}</Text>
          <Button
            title={joining ? 'Joining...' : 'Join Call'}
            onPress={joinChannel}
            disabled={joining || !engineRef.current}
          />
          <Text style={styles.instructions}>
            Join the same channel "{CHANNEL_NAME}" from another device to test.
          </Text>
        </View>
      ) : (
        <View style={styles.callContainer}>
          {/* Local video (small) */}
          <View style={styles.localVideoContainer}>
            <RtcSurfaceView canvas={{ uid: 0 }} style={styles.localVideo} />
            <Text style={styles.videoLabel}>You</Text>
          </View>

          {/* Remote video (large) */}
          {remoteUid > 0 ? (
            <View style={styles.remoteVideoContainer}>
              <RtcSurfaceView canvas={{ uid: remoteUid }} style={styles.remoteVideo} />
              <Text style={styles.videoLabel}>User {remoteUid}</Text>
            </View>
          ) : (
            <View style={styles.waitingContainer}>
              <Text style={styles.waitingText}>Waiting for others to join...</Text>
              <Text style={styles.waitingSubtext}>
                Join channel "{CHANNEL_NAME}" from another device
              </Text>
            </View>
          )}

          {/* Controls */}
          <View style={styles.controls}>
            <Button title="Leave Call" onPress={leaveChannel} color="#ff4444" />
            <TouchableOpacity onPress={() => setLogOpen(!logOpen)} style={styles.logToggle}>
              <Text style={styles.logToggleText}>
                {logOpen ? 'Hide Logs' : 'Show Logs'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Logs panel */}
      {logOpen && (
        <View style={styles.logsContainer}>
          <View style={styles.logsHeader}>
            <Text style={styles.logsTitle}>Logs</Text>
            <TouchableOpacity onPress={() => setLogs([])}>
              <Text style={styles.clearButton}>Clear</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.logsScroll}>
            {logs.map((log, index) => (
              <Text key={index} style={styles.logText}>
                {log}
              </Text>
            ))}
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  lobbyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#999',
    marginBottom: 24,
  },
  instructions: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 20,
  },
  callContainer: {
    flex: 1,
  },
  localVideoContainer: {
    position: 'absolute',
    top: 50,
    right: 16,
    width: 120,
    height: 160,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#fff',
    zIndex: 10,
  },
  localVideo: {
    flex: 1,
  },
  remoteVideoContainer: {
    flex: 1,
  },
  remoteVideo: {
    flex: 1,
  },
  videoLabel: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    color: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    fontSize: 12,
  },
  waitingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  waitingText: {
    fontSize: 20,
    color: '#fff',
    marginBottom: 8,
  },
  waitingSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
  controls: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: 12,
  },
  logToggle: {
    padding: 12,
  },
  logToggleText: {
    color: '#fff',
    fontSize: 14,
  },
  logsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    maxHeight: '40%',
    backgroundColor: 'rgba(0,0,0,0.9)',
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  logsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  logsTitle: {
    color: '#0f0',
    fontSize: 16,
    fontWeight: 'bold',
  },
  clearButton: {
    color: '#fff',
    fontSize: 14,
  },
  logsScroll: {
    padding: 12,
  },
  logText: {
    color: '#ccc',
    fontSize: 11,
    marginBottom: 4,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
});
