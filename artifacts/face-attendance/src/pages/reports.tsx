import { useState } from "react";
import { useGetAttendanceReport } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Download, FileText, Calendar as CalendarIcon, Clock } from "lucide-react";

export default function Reports() {
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]); // Simple date input for demo

  const params: any = {};
  if (roleFilter !== "all") params.role = roleFilter;
  if (date) {
    params.startDate = date;
    params.endDate = date;
  }

  const { data: report = [], isLoading } = useGetAttendanceReport(params);

  const exportCSV = () => {
    if (report.length === 0) return;
    
    const headers = ["Date", "ID", "Name", "Role", "Status", "Check In", "Check Out", "Hours"];
    const rows = report.map(r => [
      r.date,
      r.idNumber,
      r.userName,
      r.userRole,
      r.status,
      r.checkInTime ? new Date(r.checkInTime).toLocaleTimeString() : "",
      r.checkOutTime ? new Date(r.checkOutTime).toLocaleTimeString() : "",
      r.totalHours ? r.totalHours.toFixed(2) : ""
    ]);
    
    const csvContent = [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `attendance_report_${date}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase flex items-center gap-3">
            <FileText className="w-6 h-6 text-primary" />
            Audit Reports
          </h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mt-1">Exportable attendance and time records</p>
        </div>
        <Button onClick={exportCSV} disabled={report.length === 0} className="uppercase tracking-wider font-semibold">
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card className="bg-card border-border shadow-lg p-4">
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="flex items-center relative w-[200px]">
            <CalendarIcon className="absolute left-3 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input 
              type="date" 
              value={date} 
              onChange={(e) => setDate(e.target.value)}
              className="pl-10 bg-background border-border uppercase font-mono"
            />
          </div>
          
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[200px] bg-background border-border uppercase tracking-wider">
              <SelectValue placeholder="ROLE FILTER" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL ROLES</SelectItem>
              <SelectItem value="student">STUDENT</SelectItem>
              <SelectItem value="teacher">TEACHER</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-md border border-border overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Subject</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Role</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Status</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Check In</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Check Out</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold text-right">Hours</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground uppercase tracking-widest text-sm">
                    Generating report...
                  </TableCell>
                </TableRow>
              ) : report.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground uppercase tracking-widest text-sm">
                    No records for selected parameters
                  </TableCell>
                </TableRow>
              ) : (
                report.map((row, idx) => (
                  <TableRow key={`${row.userId}-${row.date}-${idx}`} className="hover:bg-muted/30 transition-colors">
                    <TableCell>
                      <div className="font-medium text-foreground">{row.userName}</div>
                      <div className="font-mono text-xs text-muted-foreground mt-1">{row.idNumber}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase text-[10px] tracking-widest">{row.userRole}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={row.status === 'present' ? 'default' : row.status === 'late' ? 'secondary' : 'destructive'} 
                        className="uppercase text-[10px] tracking-widest"
                      >
                        {row.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {row.checkInTime ? (
                        <span className="font-mono text-sm flex items-center gap-2">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          {new Date(row.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      ) : "--:--:--"}
                    </TableCell>
                    <TableCell>
                      {row.checkOutTime ? (
                        <span className="font-mono text-sm flex items-center gap-2">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          {new Date(row.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      ) : "--:--:--"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {row.totalHours ? `${row.totalHours.toFixed(1)}h` : "-"}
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
