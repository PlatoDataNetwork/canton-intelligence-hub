// @ts-nocheck — imported SIP code, kept close to the source project.
// Header avatar + dropdown for the signed-in user.
// Shows Sign in / Sign up buttons when not authenticated.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "@/sip/router-shim";
import { LogIn, LogOut, User as UserIcon, Settings, UserPlus, Wallet } from "lucide-react";
import { useAuth } from "@/sip/hooks/useAuth";
import { supabase } from "@/sip/sb";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/sip/components/ui/dropdown-menu";
import { DEFAULT_AVATAR } from "@/sip/lib/avatars";

const UserMenu = () => {
  const { user, signOut, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [avatar, setAvatar] = useState<string>(DEFAULT_AVATAR);
  const [displayName, setDisplayName] = useState<string>("");

  useEffect(() => {
    if (!user) { setAvatar(DEFAULT_AVATAR); setDisplayName(""); return; }
    let cancelled = false;
    supabase.from("profiles")
      .select("avatar_url, display_name, first_name")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setAvatar(data?.avatar_url || DEFAULT_AVATAR);
        setDisplayName(data?.display_name || data?.first_name || (user.email ?? "").split("@")[0]);
      });
    return () => { cancelled = true; };
  }, [user]);

  if (!user) {
    return null;
  }


  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={displayName || user.email || "Account"}
          className="flex items-center gap-2 h-8 pl-1 pr-2 rounded-full border border-border bg-muted/50 hover:bg-muted transition-colors"
        >
          <img
            src={avatar}
            alt={displayName || "Avatar"}
            className="w-6 h-6 rounded-full object-cover bg-muted"
            onError={(e) => { (e.currentTarget as HTMLImageElement).src = DEFAULT_AVATAR; }}
          />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 bg-popover">
        <DropdownMenuLabel className="space-y-0.5">
          <p className="text-sm font-medium truncate">{displayName || "SIP user"}</p>
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => navigate("/account")} className="cursor-pointer">
          <UserIcon className="w-4 h-4 mr-2" /> Account
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/account?tab=wallet")} className="cursor-pointer">
          <Wallet className="w-4 h-4 mr-2" /> Wallet
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => navigate("/account?tab=settings")} className="cursor-pointer">
          <Settings className="w-4 h-4 mr-2" /> Settings
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem onClick={() => navigate("/SIP-Admin")} className="cursor-pointer">
            <Settings className="w-4 h-4 mr-2" /> Management
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => { await signOut(); navigate("/"); }}
          className="cursor-pointer text-destructive focus:text-destructive"
        >
          <LogOut className="w-4 h-4 mr-2" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserMenu;
