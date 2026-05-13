import { useEffect } from "react";
import { useGetSettings, useUpdateSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Save, Settings2, Loader2, Building, Clock, AlertTriangle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

const schema = z.object({
  schoolName: z.string().min(1, "Name is required"),
  schoolStartTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
  schoolEndTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
  lateThresholdMinutes: z.coerce.number().min(0, "Must be positive"),
});

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings();
  const updateSettings = useUpdateSettings();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      schoolName: "",
      schoolStartTime: "08:00",
      schoolEndTime: "15:00",
      lateThresholdMinutes: 15,
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        schoolName: settings.schoolName,
        schoolStartTime: settings.schoolStartTime,
        schoolEndTime: settings.schoolEndTime,
        lateThresholdMinutes: settings.lateThresholdMinutes,
      });
    }
  }, [settings, form]);

  const onSubmit = (values: z.infer<typeof schema>) => {
    updateSettings.mutate({ data: values }, {
      onSuccess: () => {
        toast({ title: "Configuration Updated", description: "System parameters saved successfully." });
      },
      onError: () => {
        toast({ title: "Update Failed", description: "Could not save configuration.", variant: "destructive" });
      }
    });
  };

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[400px] w-full max-w-2xl" />
      </div>
    );
  }

  return (
    <div className="p-8 max-w-2xl space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl font-bold tracking-tight uppercase flex items-center gap-3">
          <Settings2 className="w-6 h-6 text-primary" />
          System Configuration
        </h1>
        <p className="text-muted-foreground text-sm uppercase tracking-widest mt-1">Global operational parameters</p>
      </div>

      <Card className="bg-card border-border shadow-lg">
        <CardHeader className="border-b border-border/50 bg-muted/20">
          <CardTitle className="text-sm font-semibold uppercase tracking-wider">Core Parameters</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              
              <FormField
                control={form.control}
                name="schoolName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="uppercase text-xs tracking-widest text-muted-foreground flex items-center gap-2">
                      <Building className="w-3 h-3" /> Facility Name
                    </FormLabel>
                    <FormControl>
                      <Input className="bg-background border-border" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="schoolStartTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="uppercase text-xs tracking-widest text-muted-foreground flex items-center gap-2">
                        <Clock className="w-3 h-3 text-primary" /> Start Time (HH:MM)
                      </FormLabel>
                      <FormControl>
                        <Input type="time" className="bg-background border-border font-mono" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="schoolEndTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="uppercase text-xs tracking-widest text-muted-foreground flex items-center gap-2">
                        <Clock className="w-3 h-3 text-muted-foreground" /> End Time (HH:MM)
                      </FormLabel>
                      <FormControl>
                        <Input type="time" className="bg-background border-border font-mono" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="lateThresholdMinutes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="uppercase text-xs tracking-widest text-muted-foreground flex items-center gap-2">
                      <AlertTriangle className="w-3 h-3 text-destructive" /> Late Threshold (Minutes)
                    </FormLabel>
                    <FormControl>
                      <Input type="number" min={0} className="bg-background border-border font-mono" {...field} />
                    </FormControl>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-2">
                      Subjects arriving after Start Time + Threshold will be marked LATE.
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="pt-4 border-t border-border/50">
                <Button 
                  type="submit" 
                  className="w-full uppercase font-bold tracking-wider"
                  disabled={updateSettings.isPending}
                >
                  {updateSettings.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                  Apply Configuration
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
