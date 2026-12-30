export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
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
      agent_memory: {
        Row: {
          agent_id: string
          key: string
          memory_id: string
          updated_at: string
          value: Json
        }
        Insert: {
          agent_id: string
          key: string
          memory_id?: string
          updated_at?: string
          value?: Json
        }
        Update: {
          agent_id?: string
          key?: string
          memory_id?: string
          updated_at?: string
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "agent_memory_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["agent_id"]
          },
        ]
      }
      agent_runs: {
        Row: {
          agent_id: string | null
          completed_at: string | null
          cost: number
          input: string
          output: string
          run_id: string
          started_at: string
          status: string
          tokens_used: number
          trigger_type: string
        }
        Insert: {
          agent_id?: string | null
          completed_at?: string | null
          cost?: number
          input?: string
          output?: string
          run_id?: string
          started_at?: string
          status?: string
          tokens_used?: number
          trigger_type?: string
        }
        Update: {
          agent_id?: string | null
          completed_at?: string | null
          cost?: number
          input?: string
          output?: string
          run_id?: string
          started_at?: string
          status?: string
          tokens_used?: number
          trigger_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_runs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["agent_id"]
          },
        ]
      }
      agents: {
        Row: {
          agent_id: string
          created_at: string
          description: string
          is_active: boolean
          model: string
          name: string
          system_prompt: string
          tools: Json
        }
        Insert: {
          agent_id?: string
          created_at?: string
          description?: string
          is_active?: boolean
          model?: string
          name: string
          system_prompt?: string
          tools?: Json
        }
        Update: {
          agent_id?: string
          created_at?: string
          description?: string
          is_active?: boolean
          model?: string
          name?: string
          system_prompt?: string
          tools?: Json
        }
        Relationships: []
      }
      analytics_snapshots: {
        Row: {
          attempted_at: string
          data: Json
          fetched_at: string
          last_error: string | null
          source: string
        }
        Insert: {
          attempted_at?: string
          data: Json
          fetched_at: string
          last_error?: string | null
          source: string
        }
        Update: {
          attempted_at?: string
          data?: Json
          fetched_at?: string
          last_error?: string | null
          source?: string
        }
        Relationships: []
      }
      api_key_requests: {
        Row: {
          created_at: string
          email: string
          id: number
          ip_hash: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: number
          ip_hash: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: number
          ip_hash?: string
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string
          email: string
          id: string
          key_hash: string
          key_prefix: string
          label: string | null
          last_used_at: string | null
          per_day: number
          per_minute: number
          revoked_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          key_hash: string
          key_prefix: string
          label?: string | null
          last_used_at?: string | null
          per_day?: number
          per_minute?: number
          revoked_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          key_hash?: string
          key_prefix?: string
          label?: string | null
          last_used_at?: string | null
          per_day?: number
          per_minute?: number
          revoked_at?: string | null
        }
        Relationships: []
      }
      api_request_logs: {
        Row: {
          created_at: string
          duration_ms: number
          endpoint: string
          error_code: string | null
          id: number
          status: number
        }
        Insert: {
          created_at?: string
          duration_ms: number
          endpoint: string
          error_code?: string | null
          id?: never
          status: number
        }
        Update: {
          created_at?: string
          duration_ms?: number
          endpoint?: string
          error_code?: string | null
          id?: never
          status?: number
        }
        Relationships: []
      }
      api_usage: {
        Row: {
          count: number
          key_id: string
          minute: string
        }
        Insert: {
          count?: number
          key_id: string
          minute: string
        }
        Update: {
          count?: number
          key_id?: string
          minute?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_usage_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          description: string
          end_date: string | null
          event_id: string
          event_url: string
          location: string
          source: string
          start_date: string
          title: string
        }
        Insert: {
          description?: string
          end_date?: string | null
          event_id?: string
          event_url?: string
          location?: string
          source?: string
          start_date: string
          title: string
        }
        Update: {
          description?: string
          end_date?: string | null
          event_id?: string
          event_url?: string
          location?: string
          source?: string
          start_date?: string
          title?: string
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
      companies: {
        Row: {
          company_id: string
          description: string
          headquarters: string
          name: string
          sector: string
          slug: string
          socials: Json
          website_url: string | null
        }
        Insert: {
          company_id?: string
          description?: string
          headquarters?: string
          name: string
          sector?: string
          slug: string
          socials?: Json
          website_url?: string | null
        }
        Update: {
          company_id?: string
          description?: string
          headquarters?: string
          name?: string
          sector?: string
          slug?: string
          socials?: Json
          website_url?: string | null
        }
        Relationships: []
      }
      company_analytics_events: {
        Row: {
          asn: number | null
          attribution_confidence: string
          client_event_id: string
          company_slug: string | null
          event_type: string
          expires_at: string
          id: string
          ip_hash: string
          network_prefix: unknown
          occurred_at: string
          organization: string | null
          path: string
          referrer_host: string | null
          session_key: string
          target: string | null
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        Insert: {
          asn?: number | null
          attribution_confidence?: string
          client_event_id: string
          company_slug?: string | null
          event_type: string
          expires_at?: string
          id?: string
          ip_hash: string
          network_prefix: unknown
          occurred_at?: string
          organization?: string | null
          path: string
          referrer_host?: string | null
          session_key: string
          target?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          asn?: number | null
          attribution_confidence?: string
          client_event_id?: string
          company_slug?: string | null
          event_type?: string
          expires_at?: string
          id?: string
          ip_hash?: string
          network_prefix?: unknown
          occurred_at?: string
          organization?: string | null
          path?: string
          referrer_host?: string | null
          session_key?: string
          target?: string | null
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      company_ip_registry: {
        Row: {
          active: boolean
          cidr: unknown
          company_slug: string
          created_at: string
          created_by: string | null
          id: string
          label: string
          notes: string | null
          source: string
          updated_at: string
          verified_at: string
        }
        Insert: {
          active?: boolean
          cidr: unknown
          company_slug: string
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          notes?: string | null
          source: string
          updated_at?: string
          verified_at?: string
        }
        Update: {
          active?: boolean
          cidr?: unknown
          company_slug?: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          notes?: string | null
          source?: string
          updated_at?: string
          verified_at?: string
        }
        Relationships: []
      }
      company_network_observations: {
        Row: {
          asn: number | null
          expires_at: string
          network_prefix: unknown
          observed_at: string
          organization: string | null
          source: string
        }
        Insert: {
          asn?: number | null
          expires_at?: string
          network_prefix: unknown
          observed_at?: string
          organization?: string | null
          source?: string
        }
        Update: {
          asn?: number | null
          expires_at?: string
          network_prefix?: unknown
          observed_at?: string
          organization?: string | null
          source?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          agent_id: string | null
          conversation_id: string
          ended_at: string | null
          started_at: string
          title: string
          user_id: string | null
        }
        Insert: {
          agent_id?: string | null
          conversation_id?: string
          ended_at?: string | null
          started_at?: string
          title?: string
          user_id?: string | null
        }
        Update: {
          agent_id?: string | null
          conversation_id?: string
          ended_at?: string | null
          started_at?: string
          title?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["agent_id"]
          },
        ]
      }
      crawler_visits: {
        Row: {
          crawler: string
          day: string
          first_seen: string
          hits: number
          last_seen: string
          last_status: number
          path: string
        }
        Insert: {
          crawler: string
          day?: string
          first_seen?: string
          hits?: number
          last_seen?: string
          last_status?: number
          path: string
        }
        Update: {
          crawler?: string
          day?: string
          first_seen?: string
          hits?: number
          last_seen?: string
          last_status?: number
          path?: string
        }
        Relationships: []
      }
      crm_activities: {
        Row: {
          actor_id: string | null
          contact_id: string
          created_at: string
          id: string
          kind: string
          occurred_at: string
          summary: string | null
        }
        Insert: {
          actor_id?: string | null
          contact_id: string
          created_at?: string
          id?: string
          kind: string
          occurred_at?: string
          summary?: string | null
        }
        Update: {
          actor_id?: string | null
          contact_id?: string
          created_at?: string
          id?: string
          kind?: string
          occurred_at?: string
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_activities_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_campaign_members: {
        Row: {
          added_at: string
          campaign_id: string
          contact_id: string
          created_at: string
          status: string
        }
        Insert: {
          added_at?: string
          campaign_id: string
          contact_id: string
          created_at?: string
          status?: string
        }
        Update: {
          added_at?: string
          campaign_id?: string
          contact_id?: string
          created_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_campaign_members_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "crm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_campaign_members_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_campaigns: {
        Row: {
          channel: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          status: string
        }
        Insert: {
          channel?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          status?: string
        }
        Update: {
          channel?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          status?: string
        }
        Relationships: []
      }
      crm_contacts: {
        Row: {
          avatar_url: string | null
          bio: string | null
          blog: string | null
          canton_core: boolean
          company: string | null
          contributions: number
          contributions_detail: Json
          created_at: string
          followers: number
          github_created_at: string | null
          github_id: number | null
          github_login: string
          id: string
          last_activity: string | null
          last_touched_at: string | null
          location: string | null
          name: string | null
          next_follow_up: string | null
          orgs: string[]
          owner_id: string | null
          profile_url: string
          public_email: string | null
          public_repos: number
          repo_count: number
          repos: string[]
          roles: string[]
          scope: string
          stage: string
          tags: string[]
          twitter_username: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          blog?: string | null
          canton_core?: boolean
          company?: string | null
          contributions?: number
          contributions_detail?: Json
          created_at?: string
          followers?: number
          github_created_at?: string | null
          github_id?: number | null
          github_login: string
          id?: string
          last_activity?: string | null
          last_touched_at?: string | null
          location?: string | null
          name?: string | null
          next_follow_up?: string | null
          orgs?: string[]
          owner_id?: string | null
          profile_url: string
          public_email?: string | null
          public_repos?: number
          repo_count?: number
          repos?: string[]
          roles?: string[]
          scope?: string
          stage?: string
          tags?: string[]
          twitter_username?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          blog?: string | null
          canton_core?: boolean
          company?: string | null
          contributions?: number
          contributions_detail?: Json
          created_at?: string
          followers?: number
          github_created_at?: string | null
          github_id?: number | null
          github_login?: string
          id?: string
          last_activity?: string | null
          last_touched_at?: string | null
          location?: string | null
          name?: string | null
          next_follow_up?: string | null
          orgs?: string[]
          owner_id?: string | null
          profile_url?: string
          public_email?: string | null
          public_repos?: number
          repo_count?: number
          repos?: string[]
          roles?: string[]
          scope?: string
          stage?: string
          tags?: string[]
          twitter_username?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      crm_notes: {
        Row: {
          author_id: string | null
          body: string
          contact_id: string
          created_at: string
          id: string
        }
        Insert: {
          author_id?: string | null
          body: string
          contact_id: string
          created_at?: string
          id?: string
        }
        Update: {
          author_id?: string | null
          body?: string
          contact_id?: string
          created_at?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_notes_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_tasks: {
        Row: {
          assignee_id: string | null
          contact_id: string
          created_at: string
          created_by: string | null
          done: boolean
          done_at: string | null
          due_date: string | null
          id: string
          title: string
        }
        Insert: {
          assignee_id?: string | null
          contact_id: string
          created_at?: string
          created_by?: string | null
          done?: boolean
          done_at?: string | null
          due_date?: string | null
          id?: string
          title: string
        }
        Update: {
          assignee_id?: string | null
          contact_id?: string
          created_at?: string
          created_by?: string | null
          done?: boolean
          done_at?: string | null
          due_date?: string | null
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_tasks_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "crm_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_team_members: {
        Row: {
          created_at: string
          display_name: string | null
          email: string
          id: string
          role: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email: string
          id?: string
          role?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          role?: string
          user_id?: string | null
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
          updated_at: string
          url: string
        }
        Insert: {
          article: Json
          attempts?: number
          created_at?: string
          error?: string | null
          status?: string
          updated_at?: string
          url: string
        }
        Update: {
          article?: Json
          attempts?: number
          created_at?: string
          error?: string | null
          status?: string
          updated_at?: string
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
          updated_at: string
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
          updated_at?: string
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
          updated_at?: string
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
      github_owner_snapshots: {
        Row: {
          fetched_at: string
          login: string
          payload: Json
        }
        Insert: {
          fetched_at?: string
          login: string
          payload: Json
        }
        Update: {
          fetched_at?: string
          login?: string
          payload?: Json
        }
        Relationships: []
      }
      github_repo_snapshots: {
        Row: {
          fetched_at: string
          full_name: string
          payload: Json
        }
        Insert: {
          fetched_at?: string
          full_name: string
          payload: Json
        }
        Update: {
          fetched_at?: string
          full_name?: string
          payload?: Json
        }
        Relationships: []
      }
      intel_articles: {
        Row: {
          body: string
          category: string
          entities: string[]
          impact: string
          item_ids: string[]
          published_at: string
          slug: string
          sources: Json
          status: string
          summary: string
          title: string
          updated_at: string
          verification: string
        }
        Insert: {
          body: string
          category: string
          entities?: string[]
          impact: string
          item_ids?: string[]
          published_at?: string
          slug: string
          sources?: Json
          status?: string
          summary: string
          title: string
          updated_at?: string
          verification: string
        }
        Update: {
          body?: string
          category?: string
          entities?: string[]
          impact?: string
          item_ids?: string[]
          published_at?: string
          slug?: string
          sources?: Json
          status?: string
          summary?: string
          title?: string
          updated_at?: string
          verification?: string
        }
        Relationships: []
      }
      intel_endpoints: {
        Row: {
          enabled: boolean
          id: string
          interval_minutes: number
          item_count: number
          kind: string
          last_error: string | null
          last_status: number | null
          last_success_at: string | null
          next_check_at: string
          source_id: string
          url: string
          verified: boolean
          verified_at: string | null
        }
        Insert: {
          enabled?: boolean
          id: string
          interval_minutes?: number
          item_count?: number
          kind: string
          last_error?: string | null
          last_status?: number | null
          last_success_at?: string | null
          next_check_at?: string
          source_id: string
          url: string
          verified?: boolean
          verified_at?: string | null
        }
        Update: {
          enabled?: boolean
          id?: string
          interval_minutes?: number
          item_count?: number
          kind?: string
          last_error?: string | null
          last_status?: number | null
          last_success_at?: string | null
          next_check_at?: string
          source_id?: string
          url?: string
          verified?: boolean
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intel_endpoints_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "intel_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_items: {
        Row: {
          article_slug: string | null
          canonical_url: string
          collection_method: string
          content_hash: string
          endpoint_id: string | null
          first_detected_at: string
          id: string
          published_at: string | null
          relevance: string | null
          source_id: string
          status: string
          summary: string | null
          title: string
          updated_at: string
          url: string
        }
        Insert: {
          article_slug?: string | null
          canonical_url: string
          collection_method: string
          content_hash: string
          endpoint_id?: string | null
          first_detected_at?: string
          id: string
          published_at?: string | null
          relevance?: string | null
          source_id: string
          status?: string
          summary?: string | null
          title: string
          updated_at?: string
          url: string
        }
        Update: {
          article_slug?: string | null
          canonical_url?: string
          collection_method?: string
          content_hash?: string
          endpoint_id?: string | null
          first_detected_at?: string
          id?: string
          published_at?: string | null
          relevance?: string | null
          source_id?: string
          status?: string
          summary?: string | null
          title?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "intel_items_source_fk"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "intel_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      intel_sources: {
        Row: {
          category: string
          created_at: string
          discovered_at: string | null
          id: string
          last_collected_at: string | null
          last_error: string | null
          name: string
          notes: string | null
          priority: string
          status: string
          website: string
        }
        Insert: {
          category?: string
          created_at?: string
          discovered_at?: string | null
          id: string
          last_collected_at?: string | null
          last_error?: string | null
          name: string
          notes?: string | null
          priority?: string
          status?: string
          website: string
        }
        Update: {
          category?: string
          created_at?: string
          discovered_at?: string | null
          id?: string
          last_collected_at?: string | null
          last_error?: string | null
          name?: string
          notes?: string | null
          priority?: string
          status?: string
          website?: string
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
      market_metric_buckets: {
        Row: {
          bucket: string
          count: number
          last_at: string
          metric: string
          reason: string
          value_max: number
          value_sum: number
        }
        Insert: {
          bucket: string
          count?: number
          last_at?: string
          metric: string
          reason: string
          value_max?: number
          value_sum?: number
        }
        Update: {
          bucket?: string
          count?: number
          last_at?: string
          metric?: string
          reason?: string
          value_max?: number
          value_sum?: number
        }
        Relationships: []
      }
      market_monitor_alerts: {
        Row: {
          active: boolean
          first_opened_at: string
          last_notified_at: string
          notification_count: number
          observed_at: string
          observed_count: number
          observed_value: number
          resolved_at: string | null
          rule: string
          severity: string
        }
        Insert: {
          active?: boolean
          first_opened_at?: string
          last_notified_at?: string
          notification_count?: number
          observed_at?: string
          observed_count?: number
          observed_value?: number
          resolved_at?: string | null
          rule: string
          severity: string
        }
        Update: {
          active?: boolean
          first_opened_at?: string
          last_notified_at?: string
          notification_count?: number
          observed_at?: string
          observed_count?: number
          observed_value?: number
          resolved_at?: string | null
          rule?: string
          severity?: string
        }
        Relationships: []
      }
      message_sources: {
        Row: {
          message_id: string
          message_source_id: string
          project_id: string
          source_id: string
        }
        Insert: {
          message_id: string
          message_source_id?: string
          project_id: string
          source_id: string
        }
        Update: {
          message_id?: string
          message_source_id?: string
          project_id?: string
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_sources_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["message_id"]
          },
          {
            foreignKeyName: "message_sources_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "message_sources_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["source_id"]
          },
        ]
      }
      message_tags: {
        Row: {
          message_id: string
          tag_id: string
        }
        Insert: {
          message_id: string
          tag_id: string
        }
        Update: {
          message_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_tags_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["message_id"]
          },
          {
            foreignKeyName: "message_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["tag_id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          message_id: string
          role: string
          tool_calls: Json
        }
        Insert: {
          content?: string
          conversation_id: string
          created_at?: string
          message_id?: string
          role: string
          tool_calls?: Json
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          message_id?: string
          role?: string
          tool_calls?: Json
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["conversation_id"]
          },
        ]
      }
      overview_stats: {
        Row: {
          id: string
          refreshed_at: string
          stats: Json
        }
        Insert: {
          id: string
          refreshed_at?: string
          stats?: Json
        }
        Update: {
          id?: string
          refreshed_at?: string
          stats?: Json
        }
        Relationships: []
      }
      projects: {
        Row: {
          category: string
          description: string
          founded_date: string | null
          github_org: string | null
          last_updated: string
          name: string
          project_id: string
          slug: string
          status: string
          twitter_handle: string | null
          website_url: string | null
        }
        Insert: {
          category?: string
          description?: string
          founded_date?: string | null
          github_org?: string | null
          last_updated?: string
          name: string
          project_id?: string
          slug: string
          status?: string
          twitter_handle?: string | null
          website_url?: string | null
        }
        Update: {
          category?: string
          description?: string
          founded_date?: string | null
          github_org?: string | null
          last_updated?: string
          name?: string
          project_id?: string
          slug?: string
          status?: string
          twitter_handle?: string | null
          website_url?: string | null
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
      repositories: {
        Row: {
          contributor_count: number
          forks: number
          language: string
          last_commit_at: string | null
          open_issues: number
          project_id: string
          repo_id: string
          repo_url: string
          stars: number
        }
        Insert: {
          contributor_count?: number
          forks?: number
          language?: string
          last_commit_at?: string | null
          open_issues?: number
          project_id: string
          repo_id?: string
          repo_url: string
          stars?: number
        }
        Update: {
          contributor_count?: number
          forks?: number
          language?: string
          last_commit_at?: string | null
          open_issues?: number
          project_id?: string
          repo_id?: string
          repo_url?: string
          stars?: number
        }
        Relationships: [
          {
            foreignKeyName: "repositories_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
          },
        ]
      }
      research: {
        Row: {
          author: string
          body: string
          published_at: string | null
          research_id: string
          slug: string
          tags: string[]
          title: string
        }
        Insert: {
          author?: string
          body?: string
          published_at?: string | null
          research_id?: string
          slug: string
          tags?: string[]
          title: string
        }
        Update: {
          author?: string
          body?: string
          published_at?: string | null
          research_id?: string
          slug?: string
          tags?: string[]
          title?: string
        }
        Relationships: []
      }
      research_tags: {
        Row: {
          research_id: string
          tag_id: string
        }
        Insert: {
          research_id: string
          tag_id: string
        }
        Update: {
          research_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "research_tags_research_id_fkey"
            columns: ["research_id"]
            isOneToOne: false
            referencedRelation: "research"
            referencedColumns: ["research_id"]
          },
          {
            foreignKeyName: "research_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["tag_id"]
          },
        ]
      }
      reward_submissions: {
        Row: {
          contact_email: string
          created_at: string
          description: string
          end_date: string | null
          id: string
          participation_url: string
          program_name: string
          project_name: string
          project_website: string
          reward_details: string | null
          start_date: string | null
          status: string
        }
        Insert: {
          contact_email: string
          created_at?: string
          description: string
          end_date?: string | null
          id?: string
          participation_url: string
          program_name: string
          project_name: string
          project_website: string
          reward_details?: string | null
          start_date?: string | null
          status?: string
        }
        Update: {
          contact_email?: string
          created_at?: string
          description?: string
          end_date?: string | null
          id?: string
          participation_url?: string
          program_name?: string
          project_name?: string
          project_website?: string
          reward_details?: string | null
          start_date?: string | null
          status?: string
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
      signal_tags: {
        Row: {
          signal_id: string
          tag_id: string
        }
        Insert: {
          signal_id: string
          tag_id: string
        }
        Update: {
          signal_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signal_tags_signal_id_fkey"
            columns: ["signal_id"]
            isOneToOne: false
            referencedRelation: "signals"
            referencedColumns: ["signal_id"]
          },
          {
            foreignKeyName: "signal_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["tag_id"]
          },
        ]
      }
      signals: {
        Row: {
          body: string
          company_id: string | null
          heat_score: number
          ingested_at: string
          project_id: string | null
          published_at: string | null
          signal_id: string
          signal_type: string
          source_id: string | null
          title: string
          url: string
        }
        Insert: {
          body?: string
          company_id?: string | null
          heat_score?: number
          ingested_at?: string
          project_id?: string | null
          published_at?: string | null
          signal_id?: string
          signal_type?: string
          source_id?: string | null
          title: string
          url: string
        }
        Update: {
          body?: string
          company_id?: string | null
          heat_score?: number
          ingested_at?: string
          project_id?: string | null
          published_at?: string | null
          signal_id?: string
          signal_type?: string
          source_id?: string | null
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "signals_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "signals_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "signals_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["source_id"]
          },
        ]
      }
      site_captures: {
        Row: {
          attempted_at: string
          captured_at: string | null
          image_data: string | null
          image_type: string | null
          image_url: string | null
          last_error: string | null
          meta: Json
          project_id: string
          url: string
        }
        Insert: {
          attempted_at?: string
          captured_at?: string | null
          image_data?: string | null
          image_type?: string | null
          image_url?: string | null
          last_error?: string | null
          meta?: Json
          project_id: string
          url: string
        }
        Update: {
          attempted_at?: string
          captured_at?: string | null
          image_data?: string | null
          image_type?: string | null
          image_url?: string | null
          last_error?: string | null
          meta?: Json
          project_id?: string
          url?: string
        }
        Relationships: []
      }
      social_posts: {
        Row: {
          body: string
          channel: string
          created_at: string
          dedupe_key: string
          error: string | null
          id: string
          image_id: string | null
          item_urls: string[]
          kind: string
          platform_post_id: string | null
          posted_at: string | null
          status: string
        }
        Insert: {
          body?: string
          channel: string
          created_at?: string
          dedupe_key: string
          error?: string | null
          id?: string
          image_id?: string | null
          item_urls?: string[]
          kind: string
          platform_post_id?: string | null
          posted_at?: string | null
          status?: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          dedupe_key?: string
          error?: string | null
          id?: string
          image_id?: string | null
          item_urls?: string[]
          kind?: string
          platform_post_id?: string | null
          posted_at?: string | null
          status?: string
        }
        Relationships: []
      }
      sources: {
        Row: {
          base_url: string
          last_fetched_at: string | null
          name: string
          reliability_score: number
          source_id: string
          source_type: string
        }
        Insert: {
          base_url?: string
          last_fetched_at?: string | null
          name: string
          reliability_score?: number
          source_id?: string
          source_type?: string
        }
        Update: {
          base_url?: string
          last_fetched_at?: string | null
          name?: string
          reliability_score?: number
          source_id?: string
          source_type?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          name: string
          tag_id: string
        }
        Insert: {
          name: string
          tag_id?: string
        }
        Update: {
          name?: string
          tag_id?: string
        }
        Relationships: []
      }
      tour_access: {
        Row: {
          id: number
          pass_hash: string
        }
        Insert: {
          id?: number
          pass_hash: string
        }
        Update: {
          id?: number
          pass_hash?: string
        }
        Relationships: []
      }
      tour_removed: {
        Row: {
          removed_at: string
          src: string
        }
        Insert: {
          removed_at?: string
          src: string
        }
        Update: {
          removed_at?: string
          src?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      whitepapers: {
        Row: {
          abstract: string
          file_url: string
          paper_id: string
          project_id: string | null
          published_at: string | null
          title: string
        }
        Insert: {
          abstract?: string
          file_url?: string
          paper_id?: string
          project_id?: string | null
          published_at?: string | null
          title: string
        }
        Update: {
          abstract?: string
          file_url?: string
          paper_id?: string
          project_id?: string | null
          published_at?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "whitepapers_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_market_alerts: {
        Args: never
        Returns: {
          observed_at: string
          observed_count: number
          observed_value: number
          rule: string
          severity: string
        }[]
      }
      api_consume: {
        Args: { _key_hash: string }
        Returns: {
          allowed: boolean
          day_remaining: number
          minute_remaining: number
          reason: string
        }[]
      }
      api_telemetry: { Args: { _hours: number }; Returns: Json }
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
      crawler_visit_stats: { Args: { p_days?: number }; Returns: Json }
      crm_team: {
        Args: never
        Returns: {
          display_name: string
          user_id: string
        }[]
      }
      feed_archive: {
        Args: { _count_only?: boolean; _github_projects?: string[] }
        Returns: Json
      }
      feed_archive_compact: {
        Args: { _github_projects?: string[] }
        Returns: Json
      }
      feed_articles_sync: {
        Args: { _after: string; _limit: number; _since: string }
        Returns: {
          article: Json
          attempts: number
          created_at: string
          error: string | null
          status: string
          updated_at: string
          url: string
        }[]
        SetofOptions: {
          from: "*"
          to: "feed_articles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      feed_rewritten_urls: { Args: { _urls: string[] }; Returns: string[] }
      feed_sitemap_count: { Args: never; Returns: number }
      feed_sitemap_page: {
        Args: { _limit: number; _offset: number }
        Returns: string[]
      }
      feed_sitemap_page_dated: {
        Args: { _limit: number; _offset: number }
        Returns: {
          published_at: string
          title: string
        }[]
      }
      feed_title_slug: { Args: { t: string }; Returns: string }
      genesis_passes_sold: { Args: { check_env?: string }; Returns: number }
      get_feed_article: { Args: { _url: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_crm_admin: { Args: never; Returns: boolean }
      is_crm_member: { Args: never; Returns: boolean }
      log_agent_exchange: {
        Args: {
          p_answer: string
          p_outcome: string
          p_question: string
          p_sources: Json
        }
        Returns: undefined
      }
      log_api_request: {
        Args: {
          _duration_ms: number
          _endpoint: string
          _error_code: string
          _status: number
        }
        Returns: undefined
      }
      log_crawler_visit: {
        Args: { p_crawler: string; p_path: string; p_status: number }
        Returns: undefined
      }
      open_cipx_voucher: { Args: { _project_id: string }; Returns: Json }
      prune_api_request_logs: { Args: { _limit: number }; Returns: undefined }
      ready_article_urls: { Args: never; Returns: string[] }
      record_market_metrics: { Args: { _events: Json }; Returns: Json }
      tour_check: { Args: { _pass: string }; Returns: boolean }
      tour_set_removed: {
        Args: { _pass: string; _removed: boolean; _src: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const

