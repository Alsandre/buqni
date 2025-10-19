import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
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
  RtcConnection,
} from 'react-native-agora';
import CallScreen from './src/screens/CallScreen';
import { UserRole } from './src/types';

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
  const [userRole, setUserRole] = useState<UserRole>('exerciser');
  
  const engineRef = useRef<IRtcEngine | null>(null);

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
          return true;
        } else {
          Alert.alert('Permissions Required', 'Camera and microphone permissions are required.');
          return false;
        }
      } catch (err) {
        console.error('Permission error:', err);
        return false;
      }
    }
    return true;
  };

  // Initialize Agora engine
  useEffect(() => {
    if (AGORA_APP_ID !== '74224960d57a482e833d401ddc97963e') {
      Alert.alert(
        'Setup Required',
        'Please get a free Agora App ID from console.agora.io and update App.tsx'
      );
      return;
    }

    const initEngine = async () => {
      try {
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

        // Register event handlers
        engine.registerEventHandler({
          onJoinChannelSuccess: (connection: RtcConnection, elapsed: number) => {
            setJoined(true);
            setJoining(false);
          },
          onUserJoined: (connection: RtcConnection, uid: number, elapsed: number) => {
            setRemoteUid(uid);
          },
          onUserOffline: (connection: RtcConnection, uid: number, reason: number) => {
            if (uid === remoteUid) {
              setRemoteUid(0);
            }
          },
          onError: (err: number, msg: string) => {
            console.error(`Agora Error ${err}: ${msg}`);
          },
        });
      } catch (error) {
        console.error('Init error:', error);
        Alert.alert('Initialization Error', String(error));
      }
    };

    initEngine();

    // Cleanup on unmount
    return () => {
      if (engineRef.current) {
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

    try {
      await engineRef.current.joinChannel(TOKEN, CHANNEL_NAME, 0, {
        clientRoleType: ClientRoleType.ClientRoleBroadcaster,
      });
    } catch (error) {
      console.error('Join failed:', error);
      Alert.alert('Join Failed', String(error));
      setJoining(false);
    }
  };

  const leaveChannel = async () => {
    if (!engineRef.current) return;

    try {
      await engineRef.current.leaveChannel();
      setJoined(false);
      setRemoteUid(0);
    } catch (error) {
      console.error('Leave error:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {!joined ? (
        <View style={styles.lobbyContainer}>
          <Text style={styles.title}>Buqni</Text>
          <Text style={styles.subtitle}>Exercise Together</Text>
          
          {/* Role Selection */}
          <View style={styles.roleContainer}>
            <Text style={styles.roleLabel}>Select your role:</Text>
            <View style={styles.roleButtons}>
              <TouchableOpacity
                style={[
                  styles.roleButton,
                  userRole === 'exerciser' && styles.roleButtonActive,
                ]}
                onPress={() => setUserRole('exerciser')}>
                <Text style={[
                  styles.roleButtonText,
                  userRole === 'exerciser' && styles.roleButtonTextActive,
                ]}>
                  💪 Exerciser
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.roleButton,
                  userRole === 'counter' && styles.roleButtonActive,
                ]}
                onPress={() => setUserRole('counter')}>
                <Text style={[
                  styles.roleButtonText,
                  userRole === 'counter' && styles.roleButtonTextActive,
                ]}>
                  🔢 Counter
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <Button
            title={joining ? 'Joining...' : 'Join Call'}
            onPress={joinChannel}
            disabled={joining || !engineRef.current}
          />
          <Text style={styles.instructions}>
            Join the same channel "{CHANNEL_NAME}" from another device
          </Text>
        </View>
      ) : (
        <CallScreen
          role={userRole}
          remoteUid={remoteUid}
          localUid={0}
          engine={engineRef.current!}
          onLeave={leaveChannel}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a1a',
  },
  lobbyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 18,
    color: '#999',
    marginBottom: 40,
  },
  roleContainer: {
    marginBottom: 32,
    width: '100%',
    maxWidth: 400,
  },
  roleLabel: {
    fontSize: 16,
    color: '#fff',
    marginBottom: 16,
    textAlign: 'center',
  },
  roleButtons: {
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'center',
  },
  roleButton: {
    flex: 1,
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  roleButtonActive: {
    backgroundColor: 'rgba(74,144,226,0.3)',
    borderColor: '#4A90E2',
  },
  roleButtonText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    fontWeight: '600',
  },
  roleButtonTextActive: {
    color: '#fff',
  },
  instructions: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 16,
    paddingHorizontal: 20,
  },
});
