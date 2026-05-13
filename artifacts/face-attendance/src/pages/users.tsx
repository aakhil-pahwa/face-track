import { useState } from "react";
import { useListUsers, useToggleUserStatus, useDeleteUser } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { UserPlus, Search, MoreHorizontal, Power, Trash2, ShieldAlert } from "lucide-react";
import { Link } from "wouter";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { UserRole } from "@workspace/api-client-react";

export default function UsersRegistry() {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  
  const [deleteId, setDeleteId] = useState<number | null>(null);
  
  const params: any = {};
  if (roleFilter !== "all") params.role = roleFilter;
  if (statusFilter !== "all") params.isActive = statusFilter;
  
  const { data: users = [], refetch } = useListUsers(params);
  const toggleStatus = useToggleUserStatus();
  const deleteUser = useDeleteUser();
  const { toast } = useToast();

  const filteredUsers = users.filter(user => 
    user.name.toLowerCase().includes(search.toLowerCase()) || 
    user.idNumber.toLowerCase().includes(search.toLowerCase())
  );

  const handleToggleStatus = (id: number, currentStatus: boolean) => {
    toggleStatus.mutate({ id, data: { isActive: !currentStatus } }, {
      onSuccess: () => {
        toast({ title: "Status updated" });
        refetch();
      }
    });
  };

  const handleDelete = () => {
    if (!deleteId) return;
    deleteUser.mutate({ id: deleteId }, {
      onSuccess: () => {
        toast({ title: "User deleted", variant: "default" });
        refetch();
        setDeleteId(null);
      }
    });
  };

  return (
    <div className="p-8 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight uppercase">Registry</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-widest mt-1">Manage personnel access and biometrics</p>
        </div>
        <Link href="/users/register">
          <Button className="uppercase tracking-wider font-semibold">
            <UserPlus className="w-4 h-4 mr-2" />
            New Subject
          </Button>
        </Link>
      </div>

      <Card className="bg-card border-border shadow-lg p-4">
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="SEARCH BY NAME OR ID..." 
              className="pl-9 bg-background border-border uppercase font-mono"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[180px] bg-background border-border uppercase tracking-wider">
              <SelectValue placeholder="ROLE FILTER" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL ROLES</SelectItem>
              <SelectItem value={UserRole.student}>STUDENT</SelectItem>
              <SelectItem value={UserRole.teacher}>TEACHER</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px] bg-background border-border uppercase tracking-wider">
              <SelectValue placeholder="STATUS FILTER" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ALL STATUS</SelectItem>
              <SelectItem value="true">ACTIVE</SelectItem>
              <SelectItem value="false">INACTIVE</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="rounded-md border border-border overflow-hidden">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="uppercase tracking-wider text-xs font-semibold">ID / Photo</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Subject Name</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Role</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold">Status</TableHead>
                <TableHead className="uppercase tracking-wider text-xs font-semibold text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredUsers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground uppercase tracking-widest text-sm">
                    No subjects found
                  </TableCell>
                </TableRow>
              ) : (
                filteredUsers.map((user) => (
                  <TableRow key={user.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded border border-border bg-background overflow-hidden">
                          {user.photo ? (
                            <img src={user.photo} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-primary/10">
                              <ShieldAlert className="w-4 h-4 text-primary" />
                            </div>
                          )}
                        </div>
                        <span className="font-mono text-sm text-muted-foreground">{user.idNumber}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{user.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="uppercase text-[10px] tracking-widest">{user.role}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge 
                        variant={user.isActive ? "default" : "secondary"} 
                        className={user.isActive ? "bg-primary/20 text-primary border-primary/30 uppercase text-[10px] tracking-widest" : "uppercase text-[10px] tracking-widest"}
                      >
                        {user.isActive ? "Active" : "Revoked"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel className="uppercase text-xs tracking-widest text-muted-foreground">Commands</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => handleToggleStatus(user.id, user.isActive)} className="cursor-pointer">
                            <Power className="w-4 h-4 mr-2" />
                            {user.isActive ? "Revoke Access" : "Restore Access"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setDeleteId(user.id)} className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive">
                            <Trash2 className="w-4 h-4 mr-2" />
                            Purge Record
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent className="border-destructive/20 shadow-[0_0_40px_rgba(220,38,38,0.1)]">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase tracking-wider flex items-center gap-2 text-destructive">
              <ShieldAlert className="w-5 h-5" />
              Confirm Purge
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action will permanently delete the subject's biometric data and attendance history. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="uppercase tracking-wider text-xs font-semibold">Abort</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90 uppercase tracking-wider text-xs font-semibold">
              Execute Purge
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
