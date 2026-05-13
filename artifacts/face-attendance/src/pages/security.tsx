import { useState } from "react";
import { useListSecurityLogs } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ShieldAlert, Image as ImageIcon, CheckCircle, Clock } from "lucide-react";
import { SecurityLogStatus } from "@workspace/api-client-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

export default function SecurityLogs() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  
  const params: any = { limit: 100 };
  if (statusFilter !== "all") params.status = statusFilter;
  
  const { data: logs = [], isLoading } = useListSecurityLogs(params);

  return (
    <div className="p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-destructive" />
            Security Logs
          </h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mt-1">Audit trail of system alerts and access attempts</p>
        </div>
      </div>

      <Card className="bg-card border-border shadow-lg p-4">
        <div className="flex mb-6">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[200px] bg-background border-border uppercase tracking-wider">
              <SelectValue placeholder="FILTER STATUS" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL LOGS</SelectItem>
              <SelectItem value={SecurityLogStatus.known}>KNOWN ENTITIES</SelectItem>
              <SelectItem value={SecurityLogStatus.unknown}>UNKNOWN THREATS</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-md border border-border overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="uppercase tracking-wider text-xs font-semibold w-16">Image</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Timestamp</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Classification</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Notes / Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground uppercase tracking-widest text-sm">
                    Retrieving logs...
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground uppercase tracking-widest text-sm">
                    No security events recorded
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell>
                      {log.snapshot ? (
                        <Dialog>
                          <DialogTrigger asChild>
                            <div className="w-10 h-10 rounded border border-border bg-background overflow-hidden cursor-pointer hover:border-primary transition-colors">
                              <img src={log.snapshot} alt="Snapshot" className="w-full h-full object-cover" />
                            </div>
                          </DialogTrigger>
                          <DialogContent className="sm:max-w-2xl bg-black border-border p-0 overflow-hidden">
                            <img src={log.snapshot} alt="Full Snapshot" className="w-full h-auto" />
                            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black to-transparent">
                              <p className="text-white font-mono text-sm">{new Date(log.timestamp).toLocaleString()}</p>
                            </div>
                          </DialogContent>
                        </Dialog>
                      ) : (
                        <div className="w-10 h-10 rounded border border-border bg-muted flex items-center justify-center">
                          <ImageIcon className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-mono text-foreground">{new Date(log.timestamp).toLocaleDateString()}</span>
                        <span className="font-mono text-xs text-muted-foreground flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3" />
                          {new Date(log.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={log.status === 'known' ? 'outline' : 'destructive'} 
                        className="uppercase text-[10px] tracking-widest flex w-fit items-center gap-1"
                      >
                        {log.status === 'known' ? <CheckCircle className="w-3 h-3" /> : <ShieldAlert className="w-3 h-3" />}
                        {log.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm font-mono uppercase">
                      {log.notes || "NO DETAILS"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
