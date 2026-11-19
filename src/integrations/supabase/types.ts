export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      agent_exchanges: {
        Row: {
          answer: string
          created_at: string
          id: string
          outcome: string
          question: string
          sources: Json
        }
        Insert: {
          answer?: string
          created_at?: string
          id?: string
          outcome?: string
          question: string
          sources?: Json
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          outcome?: string
          question?: string
          sources?: Json
        }
        Relationships: []
      }
      calendar_source_snapshots: {
        Row: {
          checked_at: string
          error: string | null
          events: Json
          last_success_at: string | null
          ok: boolean
          source: string
          url: string
        }
        Insert: {
          checked_at: string
          error?: string | null
          events?: Json
          last_success_at?: string | null
          ok?: boolean
          source: string
          url: string
        }
        Update: {
          checked_at?: string
          error?: string | null
          events?: Json
          last_success_at?: string | null
          ok?: boolean
          source?: string
          url?: string
        }
        Relationships: []
      }
      cip_index_ticks: {
        Row: {
          extended: number | null
          pure: number | null
          ts: string
        }
        Insert: {
          extended?: number | null
          pure?: number | null
          ts?: string
        }
        Update: {
          extended?: number | null
          pure?: number | null
          ts?: string
        }
        Relationships: []
      }
      cip_live_portfolio: {
        Row: {
          cc_price: number
          holdings: Json
          id: string
          initial_capital: number
          start_date: string
          started_at: string
        }
        Insert: {
          cc_price: number
          holdings: Json
          id: string
          initial_capital: number
          start_date: string
          started_at?: string
        }
        Update: {
          cc_price?: number
          holdings?: Json
          id?: string
          initial_capital?: number
          start_date?: string
          started_at?: string
        }
        Relationships: []
      }
      cip_market_snapshots: {
        Row: {
          captured_at: string
          day: string
          markets: Json
        }
        Insert: {
          captured_at?: string
          day: string
          markets: Json
        }
        Update: {
          captured_at?: string
          day?: string
          markets?: Json
        }
        Relationships: []
      }
      cipx_voucher_claims: {
        Row: {
          amount_usd: number
          code: string
          consent_at: string
          created_at: string
          display_name: string | null
          email: string
          id: string
          project_id: string
          status: string
          user_id: string
          wallet_address: string
        }
        Insert: {
          amount_usd: number
          code: string
          consent_at: string
          created_at?: string
          display_name?: string | null
          email: string
          id?: string
          project_id: string
          status?: string
          user_id: string
          wallet_address: string
        }
        Update: {
          amount_usd?: number
          code?: string
          consent_at?: string
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          project_id?: string
          status?: string
          user_id?: string
          wallet_address?: string
        }
        Relationships: []
      }
      cipx_voucher_key: {
        Row: {
          id: number
          secret: string
        }
        Insert: {
          id?: number
          secret: string
        }
        Update: {
          id?: number
          secret?: string
        }
        Relationships: []
      }
      dashboard_docs: {
        Row: {
          collection: string
          data: Json
          id: string
          updated_at: string
        }
        Insert: {
          collection: string
          data?: Json
          id: string
          updated_at?: string
        }
        Update: {
          collection?: string
          data?: Json
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      equity_briefs: {
        Row: {
          brief: string | null
          change_pct: number | null
          generated_at: string
          inception_pct: number | null
          index_value: number | null
          price: number | null
          ticker: string
        }
        Insert: {
          brief?: string | null
          change_pct?: number | null
          generated_at?: string
          inception_pct?: number | null
          index_value?: number | null
          price?: number | null
          ticker: string
        }
        Update: {
          brief?: string | null
          change_pct?: number | null
          generated_at?: string
          inception_pct?: number | null
          index_value?: number | null
          price?: number | null
          ticker?: string
        }
        Relationships: []
      }
      feed_articles: {
        Row: {
          article: Json
          attempts: number
          created_at: string
          error: string | null
          status: string
          url: string
        }
        Insert: {
          article: Json
          attempts?: number
          created_at?: string
          error?: string | null
          status?: string
          url: string
        }
        Update: {
          article?: Json
          attempts?: number
          created_at?: string
          error?: string | null
          status?: string
          url?: string
        }
        Relationships: []
      }
      feed_items: {
        Row: {
          description: string
          fetched_at: string
          host: string
          id: string
          meta: Json
          project_ids: string[]
          published_at: string | null
          source_type: string
          title: string
          url: string
        }
        Insert: {
          description?: string
          fetched_at?: string
          host?: string
          id: string
          meta?: Json
          project_ids?: string[]
          published_at?: string | null
          source_type?: string
          title: string
          url: string
        }
        Update: {
          description?: string
          fetched_at?: string
          host?: string
          id?: string
          meta?: Json
          project_ids?: string[]
          published_at?: string | null
          source_type?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      feed_sync_state: {
        Row: {
          key: string
          updated_at: string
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json
        }
        Relationships: []
      }
      genesis_passes: {
        Row: {
          created_at: string
          environment: string
          id: string
          paddle_customer_id: string | null
          paddle_transaction_id: string
          price_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          environment: string
          id?: string
          paddle_customer_id?: string | null
          paddle_transaction_id: string
          price_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          paddle_customer_id?: string | null
          paddle_transaction_id?: string
          price_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      intelligence_feed: {
        Row: {
          fetched_at: string
          id: string
          image_url: string | null
          published_at: string | null
          snippet: string | null
          source: string | null
          title: string
          topic: string
          url: string
        }
        Insert: {
          fetched_at?: string
          id?: string
          image_url?: string | null
          published_at?: string | null
          snippet?: string | null
          source?: string | null
          title: string
          topic: string
          url: string
        }
        Update: {
          fetched_at?: string
          id?: string
          image_url?: string | null
          published_at?: string | null
          snippet?: string | null
          source?: string | null
          title?: string
          topic?: string
          url?: string
        }
        Relationships: []
      }
      registry_additions: {
        Row: {
          first_seen: string
          id: string
          last_seen: string
          name: string
          project: Json
          source: string
        }
        Insert: {
          first_seen?: string
          id: string
          last_seen?: string
          name: string
          project: Json
          source: string
        }
        Update: {
          first_seen?: string
          id?: string
          last_seen?: string
          name?: string
          project?: Json
          source?: string
        }
        Relationships: []
      }
      registry_sync_runs: {
        Row: {
          added: number | null
          cctools_seen: number | null
          error: string | null
          id: number
          official_seen: number | null
          ok: boolean
          pending: number | null
          started_at: string
        }
        Insert: {
          added?: number | null
          cctools_seen?: number | null
          error?: string | null
          id?: never
          official_seen?: number | null
          ok?: boolean
          pending?: number | null
          started_at?: string
        }
        Update: {
          added?: number | null
          cctools_seen?: number | null
          error?: string | null
          id?: never
          official_seen?: number | null
          ok?: boolean
          pending?: number | null
          started_at?: string
        }
        Relationships: []
      }
      route_seo_overrides: {
        Row: {
          created_at: string
          description: string | null
          id: string
          lang: string | null
          og_image_url: string | null
          path: string
          title: string | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          lang?: string | null
          og_image_url?: string | null
          path: string
          title?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          lang?: string | null
          og_image_url?: string | null
          path?: string
          title?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_cipx_voucher: {
        Args: {
          _amount: number
          _code: string
          _display_name: string
          _exp: number
          _project_id: string
          _sig: string
          _wallet: string
        }
        Returns: number
      }
      feed_rewritten_urls: { Args: { _urls: string[] }; Returns: string[] }
      genesis_passes_sold: { Args: { check_env?: string }; Returns: number }
      get_feed_article: { Args: { _url: string }; Returns: Json }
      log_agent_exchange: {
        Args: {
          p_answer: string
          p_outcome: string
          p_question: string
          p_sources: Json
        }
        Returns: undefined
      }
      open_cipx_voucher: { Args: { _project_id: string }; Returns: Json }
      ready_article_urls: { Args: never; Returns: string[] }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
