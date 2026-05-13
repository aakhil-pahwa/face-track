import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useCreateUser } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { loadFaceApiModels, getFaceDescriptor } from "@/lib/face-api";
import { Camera, RefreshCw, Save, ArrowLeft, Fingerprint, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { UserInputRole } from "@workspace/api-client-react";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  role: z.enum([UserInputRole.student, UserInputRole.teacher]),
  idNumber: z.string().min(1, "ID Number is required"),
});

export default function RegisterUser() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [faceDescriptor, setFaceDescriptor] = useState<string | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  
  const createUser = useCreateUser();

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      role: UserInputRole.student,
      idNumber: "",
    },
  });

  const startCamera = async () => {
    try {
      await loadFaceApiModels();
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "user" } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        setStream(mediaStream);
        setIsCameraReady(true);
      }
    } catch (err) {
      toast({ title: "Camera error", description: "Failed to access webcam", variant: "destructive" });
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setIsCameraReady(false);
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const captureFace = async () => {
    if (!videoRef.current) return;
    
    setIsCapturing(true);
    try {
      const detection = await getFaceDescriptor(videoRef.current);
      
      if (detection) {
        // Get image data
        const canvas = document.createElement('canvas');
        canvas.width = videoRef.current.videoWidth;
        canvas.height = videoRef.current.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0);
          setCapturedPhoto(canvas.toDataURL('image/jpeg', 0.8));
        }
        
        setFaceDescriptor(JSON.stringify(Array.from(detection.descriptor)));
        toast({ title: "Biometric signature acquired", description: "Face data successfully captured." });
      } else {
        toast({ title: "Scan failed", description: "No face detected. Please face the camera directly.", variant: "destructive" });
      }
    } catch (err) {
      toast({ title: "Error", description: "Failed to process image.", variant: "destructive" });
    } finally {
      setIsCapturing(false);
    }
  };

  const onSubmit = (values: z.infer<typeof schema>) => {
    if (!faceDescriptor) {
      toast({ title: "Missing data", description: "Biometric capture is required.", variant: "destructive" });
      return;
    }

    createUser.mutate({
      data: {
        ...values,
        photo: capturedPhoto || undefined,
        faceDescriptor,
      }
    }, {
      onSuccess: () => {
        toast({ title: "Subject registered successfully" });
        setLocation("/users");
      },
      onError: (err) => {
        toast({ title: "Registration failed", description: err.message, variant: "destructive" });
      }
    });
  };

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => setLocation("/users")}>
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase">Subject Enrollment</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mt-1">Register new personnel to the system</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card className="bg-card border-border shadow-lg overflow-hidden flex flex-col">
          <div className="p-4 border-b border-border/50 bg-muted/20">
            <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
              <Camera className="w-4 h-4 text-primary" />
              Biometric Capture
            </h2>
          </div>
          <CardContent className="p-6 flex-1 flex flex-col items-center justify-center gap-6">
            <div className="w-full aspect-video bg-black rounded-xl border border-border overflow-hidden relative shadow-inner">
              {capturedPhoto ? (
                <>
                  <img src={capturedPhoto} alt="Captured" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-primary/10 flex items-center justify-center">
                    <Fingerprint className="w-16 h-16 text-primary drop-shadow-[0_0_8px_var(--color-primary)]" />
                  </div>
                </>
              ) : (
                <>
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    muted 
                    className={`w-full h-full object-cover ${!isCameraReady ? 'hidden' : ''}`}
                  />
                  {!isCameraReady && (
                    <div className="absolute inset-0 flex items-center justify-center text-muted-foreground flex-col gap-2 uppercase text-xs tracking-widest font-semibold">
                      <Loader2 className="w-8 h-8 animate-spin text-primary" />
                      Initializing optics...
                    </div>
                  )}
                  {isCameraReady && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                      <div className="w-48 h-64 border-2 border-dashed border-primary/50 rounded-full" />
                    </div>
                  )}
                </>
              )}
            </div>

            {capturedPhoto ? (
              <Button variant="outline" className="w-full uppercase font-bold tracking-wider" onClick={() => {
                setCapturedPhoto(null);
                setFaceDescriptor(null);
              }}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Discard & Recapture
              </Button>
            ) : (
              <Button 
                className="w-full uppercase font-bold tracking-wider h-12 relative overflow-hidden group" 
                onClick={captureFace}
                disabled={!isCameraReady || isCapturing}
              >
                {isCapturing ? (
                  <Loader2 className="w-5 h-5 animate-spin relative z-10" />
                ) : (
                  <>
                    <span className="relative z-10 flex items-center">
                      <Fingerprint className="w-5 h-5 mr-2" />
                      Acquire Signature
                    </span>
                    <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent_0%,rgba(255,255,255,0.2)_50%,transparent_100%)] translate-x-[-100%] group-hover:animate-[shimmer_1.5s_infinite]" />
                  </>
                )}
              </Button>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-lg">
          <div className="p-4 border-b border-border/50 bg-muted/20">
            <h2 className="text-sm font-semibold uppercase tracking-wider flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-primary" />
              Subject Identity
            </h2>
          </div>
          <CardContent className="p-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="uppercase text-xs tracking-widest text-muted-foreground">Full Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter full name" className="bg-background border-border h-11" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="idNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="uppercase text-xs tracking-widest text-muted-foreground">ID Number</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter unique ID" className="bg-background border-border h-11 font-mono uppercase" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="uppercase text-xs tracking-widest text-muted-foreground">Role</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="bg-background border-border h-11 uppercase tracking-wider">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value={UserInputRole.student}>STUDENT</SelectItem>
                          <SelectItem value={UserInputRole.teacher}>TEACHER</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="pt-4 border-t border-border/50">
                  <Button 
                    type="submit" 
                    className="w-full uppercase font-bold tracking-wider h-12"
                    disabled={createUser.isPending || !faceDescriptor}
                  >
                    {createUser.isPending ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Save className="w-5 h-5 mr-2" />}
                    Finalize Enrollment
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
