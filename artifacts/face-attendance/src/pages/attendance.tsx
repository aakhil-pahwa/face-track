import { useEffect, useRef, useState, useCallback } from "react";
import { useRecognizeFace, useMarkCheckIn, useMarkCheckOut, useCreateSecurityLog } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { loadFaceApiModels, getFaceDescriptor } from "@/lib/face-api";
import * as faceapi from '@vladmandic/face-api';
import { Camera, ScanFace, UserCheck, ShieldAlert, Power, Loader2, Maximize, Bell, BellOff } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { User } from "@workspace/api-client-react";

function playAlertSound() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const beepFreqs = [880, 660, 880];
    beepFreqs.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, now + i * 0.18);
      gain.gain.setValueAtTime(0.18, now + i * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.18 + 0.15);
      osc.start(now + i * 0.18);
      osc.stop(now + i * 0.18 + 0.15);
    });
    setTimeout(() => ctx.close(), 1000);
  } catch {
    // AudioContext not supported
  }
}

async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!("Notification" in window)) return "denied";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  return await Notification.requestPermission();
}

function sendBrowserNotification(snapshot: string | null) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const opts: NotificationOptions = {
    body: "An unidentified individual was detected at the scanner. Check security logs.",
    icon: snapshot ?? undefined,
    badge: snapshot ?? undefined,
    tag: "unknown-face-alert",
    requireInteraction: false,
  };
  new Notification("⚠ SECURITY ALERT — Unknown Face Detected", opts);
}

export default function AttendanceScanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [isInitializing, setIsInitializing] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recognizedUser, setRecognizedUser] = useState<User | null>(null);
  const [lastScanTime, setLastScanTime] = useState(0);
  const [cameraError, setCameraError] = useState("");
  const [notifPermission, setNotifPermission] = useState<NotificationPermission>(
    "Notification" in window ? Notification.permission : "denied"
  );
  const lastAlertTimeRef = useRef(0);

  const recognizeFace = useRecognizeFace();
  const markCheckIn = useMarkCheckIn();
  const markCheckOut = useMarkCheckOut();
  const createSecurityLog = useCreateSecurityLog();
  const { toast } = useToast();

  const handleEnableNotifications = async () => {
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
  };

  const startCamera = async () => {
    try {
      setCameraError("");
      setIsInitializing(true);
      await loadFaceApiModels();
      
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } } 
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        setStream(mediaStream);
      }
      setIsInitializing(false);
      setIsScanning(true);
    } catch (err) {
      console.error("Camera error:", err);
      setCameraError("Failed to access camera. Please check permissions.");
      setIsInitializing(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsScanning(false);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const handleManualAction = (action: 'in' | 'out') => {
    if (!recognizedUser) return;
    
    const mutation = action === 'in' ? markCheckIn : markCheckOut;
    mutation.mutate({ data: { userId: recognizedUser.id } }, {
      onSuccess: () => {
        toast({
          title: `Check-${action} Successful`,
          description: `${recognizedUser.name} has been marked.`,
        });
        setRecognizedUser(null);
      },
      onError: (err) => {
        toast({
          title: "Action Failed",
          description: "Could not process attendance.",
          variant: "destructive",
        });
      }
    });
  };

  // Video processing loop
  useEffect(() => {
    if (!isScanning || !videoRef.current || !canvasRef.current || isInitializing) return;

    let animationFrameId: number;

    const processVideo = async () => {
      if (videoRef.current && canvasRef.current && videoRef.current.readyState === 4) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        
        // Match canvas dimensions to video
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
        }

        try {
          const detection = await faceapi.detectSingleFace(video)
            .withFaceLandmarks()
            .withFaceDescriptor();

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            if (detection) {
              const dims = faceapi.matchDimensions(canvas, video, true);
              const resizedDetections = faceapi.resizeResults(detection, dims);
              
              // Draw box
              const box = resizedDetections.detection.box;
              
              const now = Date.now();
              // Scan every 2 seconds if a face is detected
              if (now - lastScanTime > 2000) {
                setLastScanTime(now);
                
                recognizeFace.mutate({ 
                  data: { descriptor: JSON.stringify(Array.from(detection.descriptor)) } 
                }, {
                  onSuccess: (result) => {
                    if (result.matched && result.user) {
                      setRecognizedUser(result.user);
                      
                      // Auto check-in logic could go here, for now we require manual action
                      
                      // Draw green box
                      const drawBox = new faceapi.draw.DrawBox(box, { label: result.user.name, boxColor: '#0ea5e9' });
                      drawBox.draw(canvas);
                    } else {
                      setRecognizedUser(null);
                      // Draw red box
                      const drawBox = new faceapi.draw.DrawBox(box, { label: "UNKNOWN", boxColor: '#ef4444' });
                      drawBox.draw(canvas);
                      
                      // Create security log
                      const snapshot = getSnapshot();
                      if (snapshot) {
                        createSecurityLog.mutate({
                          data: { status: 'unknown', snapshot, notes: 'Unknown face detected at scanner' }
                        });
                      }

                      // Alert: sound + browser notification (10-second cooldown)
                      const alertNow = Date.now();
                      if (alertNow - lastAlertTimeRef.current > 10000) {
                        lastAlertTimeRef.current = alertNow;
                        playAlertSound();
                        sendBrowserNotification(snapshot);
                        toast({
                          title: "⚠ Security Alert",
                          description: "Unknown face detected at scanner.",
                          variant: "destructive",
                        });
                      }
                    }
                  }
                });
              } else {
                // Keep drawing box with current state color
                const color = recognizedUser ? '#0ea5e9' : (lastScanTime > 0 && !recognizedUser ? '#ef4444' : '#ffffff');
                const label = recognizedUser ? recognizedUser.name : (lastScanTime > 0 ? "UNKNOWN" : "SCANNING...");
                const drawBox = new faceapi.draw.DrawBox(box, { label, boxColor: color });
                drawBox.draw(canvas);
              }
            } else {
              // No face
              if (Date.now() - lastScanTime > 5000) {
                setRecognizedUser(null); // Clear after 5 seconds of no face
              }
            }
          }
        } catch (err) {
          // Ignore processing errors
        }
      }
      
      animationFrameId = requestAnimationFrame(processVideo);
    };

    processVideo();

    return () => cancelAnimationFrame(animationFrameId);
  }, [isScanning, isInitializing, lastScanTime, recognizedUser, recognizeFace, createSecurityLog]);

  const getSnapshot = () => {
    if (!videoRef.current) return null;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      return canvas.toDataURL('image/jpeg', 0.8);
    }
    return null;
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen().catch(err => {
        console.error("Error attempting to enable fullscreen:", err);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  return (
    <div className="p-8 h-[calc(100vh-2rem)] flex flex-col animate-in fade-in duration-500" ref={containerRef}>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase flex items-center gap-3">
            <ScanFace className="text-primary w-6 h-6" />
            Live Telemetry Scanner
          </h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mt-1">
            Facial Recognition & Attendance Logging
          </p>
        </div>
        
        <div className="flex gap-3 items-center">
          {notifPermission !== "granted" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleEnableNotifications}
              disabled={notifPermission === "denied"}
              className="uppercase tracking-wider font-semibold text-xs gap-2 border-yellow-500/40 text-yellow-400 hover:bg-yellow-500/10"
              title={notifPermission === "denied" ? "Notifications blocked by browser" : "Enable alert notifications"}
            >
              <BellOff className="w-3.5 h-3.5" />
              {notifPermission === "denied" ? "Alerts Blocked" : "Enable Alerts"}
            </Button>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-primary/30 bg-primary/5 text-primary text-xs font-semibold uppercase tracking-wider">
              <Bell className="w-3.5 h-3.5" />
              Alerts On
            </div>
          )}
          <Button variant="outline" size="icon" onClick={toggleFullscreen} title="Fullscreen">
            <Maximize className="w-4 h-4" />
          </Button>
          <Button 
            variant={isScanning ? "destructive" : "default"} 
            onClick={isScanning ? stopCamera : startCamera}
            className="uppercase tracking-wider font-semibold"
          >
            <Power className="w-4 h-4 mr-2" />
            {isScanning ? "Halt Scanner" : "Initialize Scanner"}
          </Button>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-0">
        <div className="lg:col-span-3 bg-black rounded-xl border border-border overflow-hidden relative shadow-2xl flex items-center justify-center">
          {cameraError ? (
            <div className="text-destructive flex flex-col items-center">
              <ShieldAlert className="w-12 h-12 mb-4" />
              <p className="uppercase tracking-widest font-semibold">{cameraError}</p>
            </div>
          ) : isInitializing ? (
            <div className="text-primary flex flex-col items-center">
              <Loader2 className="w-12 h-12 mb-4 animate-spin" />
              <p className="uppercase tracking-widest font-semibold animate-pulse">Initializing Biometrics...</p>
            </div>
          ) : !isScanning ? (
            <div className="text-muted-foreground flex flex-col items-center">
              <Camera className="w-12 h-12 mb-4 opacity-50" />
              <p className="uppercase tracking-widest font-semibold">Scanner Offline</p>
            </div>
          ) : null}

          <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            className={`absolute inset-0 w-full h-full object-cover ${!isScanning || isInitializing ? 'hidden' : ''}`}
          />
          <canvas 
            ref={canvasRef} 
            className={`absolute inset-0 w-full h-full object-cover pointer-events-none ${!isScanning || isInitializing ? 'hidden' : ''}`}
          />
          
          {isScanning && !isInitializing && (
            <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-black/60 backdrop-blur-sm text-primary border border-primary/30 rounded-full text-xs font-mono uppercase">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_8px_var(--color-primary)]" />
              REC_ACTIVE
            </div>
          )}
          
          <div className="absolute inset-0 pointer-events-none bg-[linear-gradient(to_right,#0ea5e911_1px,transparent_1px),linear-gradient(to_bottom,#0ea5e911_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,#000_70%,transparent_100%)]" />
        </div>

        <div className="bg-card border-border rounded-xl shadow-lg flex flex-col overflow-hidden">
          <div className="p-4 border-b border-border/50 bg-muted/20">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Subject Profile</h2>
          </div>
          
          <div className="flex-1 p-6 flex flex-col items-center justify-center text-center">
            {recognizedUser ? (
              <div className="w-full space-y-6 animate-in zoom-in duration-300">
                <div className="w-32 h-32 mx-auto rounded-xl border-2 border-primary overflow-hidden relative bg-muted shadow-[0_0_30px_rgba(14,165,233,0.2)]">
                  {recognizedUser.photo ? (
                    <img src={recognizedUser.photo} alt={recognizedUser.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-primary/10">
                      <UserCheck className="w-12 h-12 text-primary" />
                    </div>
                  )}
                  <div className="absolute inset-0 ring-1 ring-inset ring-primary/20 rounded-xl" />
                </div>
                
                <div>
                  <h3 className="text-xl font-bold tracking-tight">{recognizedUser.name}</h3>
                  <div className="flex items-center justify-center gap-2 mt-2">
                    <Badge variant="outline" className="uppercase tracking-widest">{recognizedUser.role}</Badge>
                    <span className="text-sm text-muted-foreground font-mono">{recognizedUser.idNumber}</span>
                  </div>
                </div>
                
                <div className="pt-4 space-y-3 w-full">
                  <Button 
                    className="w-full uppercase font-bold tracking-wider h-12" 
                    onClick={() => handleManualAction('in')}
                    disabled={markCheckIn.isPending}
                  >
                    {markCheckIn.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Mark Present (IN)
                  </Button>
                  <Button 
                    variant="outline" 
                    className="w-full uppercase font-bold tracking-wider h-12 border-muted-foreground/30 hover:bg-secondary" 
                    onClick={() => handleManualAction('out')}
                    disabled={markCheckOut.isPending}
                  >
                    {markCheckOut.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Mark Departed (OUT)
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-muted-foreground flex flex-col items-center opacity-50">
                <ScanFace className="w-16 h-16 mb-4" />
                <p className="uppercase tracking-widest font-semibold text-sm">Awaiting Subject</p>
                <div className="w-full h-1 bg-border rounded-full mt-8 overflow-hidden">
                  <div className="h-full bg-primary/50 w-1/3 rounded-full animate-[scan_2s_ease-in-out_infinite]" />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
