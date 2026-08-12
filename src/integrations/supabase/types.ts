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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      achievements: {
        Row: {
          category: string
          description: string
          icon: string
          key: string
          max_level: number
          name: string
          source: string
          targets: number[]
          xp_rewards: number[]
        }
        Insert: {
          category: string
          description: string
          icon?: string
          key: string
          max_level?: number
          name: string
          source: string
          targets: number[]
          xp_rewards: number[]
        }
        Update: {
          category?: string
          description?: string
          icon?: string
          key?: string
          max_level?: number
          name?: string
          source?: string
          targets?: number[]
          xp_rewards?: number[]
        }
        Relationships: []
      }
      allowed_emails: {
        Row: {
          added_at: string
          email: string
        }
        Insert: {
          added_at?: string
          email: string
        }
        Update: {
          added_at?: string
          email?: string
        }
        Relationships: []
      }
      couple_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          expires_at: string
          id: string
          inviter_id: string
          token: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at: string
          id?: string
          inviter_id: string
          token: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          inviter_id?: string
          token?: string
        }
        Relationships: []
      }
      couple_share_settings: {
        Row: {
          share_calendar: boolean
          share_finance: boolean
          share_goals: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          share_calendar?: boolean
          share_finance?: boolean
          share_goals?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          share_calendar?: boolean
          share_finance?: boolean
          share_goals?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      couples: {
        Row: {
          connected_at: string
          id: string
          user_a: string
          user_b: string
        }
        Insert: {
          connected_at?: string
          id?: string
          user_a: string
          user_b: string
        }
        Update: {
          connected_at?: string
          id?: string
          user_a?: string
          user_b?: string
        }
        Relationships: []
      }
      cron_runs: {
        Row: {
          id: string
          job_name: string
          payload: Json | null
          ran_at: string
        }
        Insert: {
          id?: string
          job_name: string
          payload?: Json | null
          ran_at?: string
        }
        Update: {
          id?: string
          job_name?: string
          payload?: Json | null
          ran_at?: string
        }
        Relationships: []
      }
      daily_devotionals: {
        Row: {
          application: string
          created_at: string
          date: string
          question: string
          reflection: string
          verse_reference: string
          verse_text: string
        }
        Insert: {
          application: string
          created_at?: string
          date: string
          question: string
          reflection: string
          verse_reference: string
          verse_text: string
        }
        Update: {
          application?: string
          created_at?: string
          date?: string
          question?: string
          reflection?: string
          verse_reference?: string
          verse_text?: string
        }
        Relationships: []
      }
      event_checklist_items: {
        Row: {
          created_at: string
          done: boolean
          event_id: string
          id: string
          position: number
          text: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          done?: boolean
          event_id: string
          id?: string
          position?: number
          text: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          done?: boolean
          event_id?: string
          id?: string
          position?: number
          text?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_checklist_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          all_day: boolean
          category: string
          color: string | null
          created_at: string
          created_by: string
          description: string | null
          end_at: string | null
          id: string
          location: string | null
          notified_at: string | null
          reminder_minutes: number | null
          shared_with_partner: boolean
          start_at: string
          title: string
          updated_at: string
        }
        Insert: {
          all_day?: boolean
          category?: string
          color?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          end_at?: string | null
          id?: string
          location?: string | null
          notified_at?: string | null
          reminder_minutes?: number | null
          shared_with_partner?: boolean
          start_at: string
          title: string
          updated_at?: string
        }
        Update: {
          all_day?: boolean
          category?: string
          color?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          end_at?: string | null
          id?: string
          location?: string | null
          notified_at?: string | null
          reminder_minutes?: number | null
          shared_with_partner?: boolean
          start_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      exercise_sets: {
        Row: {
          created_at: string
          exercise_name: string
          id: string
          reps: number | null
          set_number: number
          weight: number | null
          workout_log_id: string
        }
        Insert: {
          created_at?: string
          exercise_name: string
          id?: string
          reps?: number | null
          set_number: number
          weight?: number | null
          workout_log_id: string
        }
        Update: {
          created_at?: string
          exercise_name?: string
          id?: string
          reps?: number | null
          set_number?: number
          weight?: number | null
          workout_log_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_sets_workout_log_id_fkey"
            columns: ["workout_log_id"]
            isOneToOne: false
            referencedRelation: "workout_logs"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_budgets: {
        Row: {
          amount_cents: number
          category_id: string
          created_at: string
          created_by: string | null
          id: string
          month: string
          shared_with_partner: boolean
          updated_at: string
        }
        Insert: {
          amount_cents: number
          category_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          month: string
          shared_with_partner?: boolean
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          category_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          month?: string
          shared_with_partner?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_cards: {
        Row: {
          active: boolean
          alias: string | null
          closing_day: number
          color: string | null
          created_at: string
          created_by: string | null
          due_day: number
          id: string
          name: string
          shared_with_partner: boolean
          updated_at: string
        }
        Insert: {
          active?: boolean
          alias?: string | null
          closing_day: number
          color?: string | null
          created_at?: string
          created_by?: string | null
          due_day: number
          id?: string
          name: string
          shared_with_partner?: boolean
          updated_at?: string
        }
        Update: {
          active?: boolean
          alias?: string | null
          closing_day?: number
          color?: string | null
          created_at?: string
          created_by?: string | null
          due_day?: number
          id?: string
          name?: string
          shared_with_partner?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      finance_categories: {
        Row: {
          color: string | null
          created_at: string
          created_by: string | null
          emoji: string | null
          id: string
          kind: string
          name: string
          sort_order: number
        }
        Insert: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          emoji?: string | null
          id?: string
          kind: string
          name: string
          sort_order?: number
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          emoji?: string | null
          id?: string
          kind?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      finance_debts: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          installments_paid: number
          installments_total: number | null
          name: string
          next_due_on: string | null
          note: string | null
          paid_cents: number
          shared_with_partner: boolean
          total_cents: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          installments_paid?: number
          installments_total?: number | null
          name: string
          next_due_on?: string | null
          note?: string | null
          paid_cents?: number
          shared_with_partner?: boolean
          total_cents: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          installments_paid?: number
          installments_total?: number | null
          name?: string
          next_due_on?: string | null
          note?: string | null
          paid_cents?: number
          shared_with_partner?: boolean
          total_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      finance_monthly_summaries: {
        Row: {
          created_at: string
          created_by: string
          highlights: Json | null
          id: string
          month: string
          summary: string
        }
        Insert: {
          created_at?: string
          created_by: string
          highlights?: Json | null
          id?: string
          month: string
          summary: string
        }
        Update: {
          created_at?: string
          created_by?: string
          highlights?: Json | null
          id?: string
          month?: string
          summary?: string
        }
        Relationships: []
      }
      finance_recurring: {
        Row: {
          active: boolean
          amount_cents: number
          card_id: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          day_of_month: number
          ends_on: string | null
          id: string
          kind: string
          name: string
          note: string | null
          shared_with_partner: boolean
          starts_on: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          amount_cents: number
          card_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          day_of_month: number
          ends_on?: string | null
          id?: string
          kind: string
          name: string
          note?: string | null
          shared_with_partner?: boolean
          starts_on?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          amount_cents?: number
          card_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          day_of_month?: number
          ends_on?: string | null
          id?: string
          kind?: string
          name?: string
          note?: string | null
          shared_with_partner?: boolean
          starts_on?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_recurring_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "finance_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_recurring_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_savings_goals: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          current_cents: number
          emoji: string | null
          id: string
          name: string
          shared_with_partner: boolean
          target_cents: number
          target_date: string | null
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_cents?: number
          emoji?: string | null
          id?: string
          name: string
          shared_with_partner?: boolean
          target_cents: number
          target_date?: string | null
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          current_cents?: number
          emoji?: string | null
          id?: string
          name?: string
          shared_with_partner?: boolean
          target_cents?: number
          target_date?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      finance_transactions: {
        Row: {
          amount_cents: number
          card_id: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          id: string
          installment_group: string | null
          installment_number: number | null
          installments_total: number | null
          kind: string
          note: string | null
          occurred_on: string
          purchase_date: string | null
          recurring_id: string | null
          recurring_month: string | null
          shared_with_partner: boolean
          status: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          card_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          installment_group?: string | null
          installment_number?: number | null
          installments_total?: number | null
          kind: string
          note?: string | null
          occurred_on?: string
          purchase_date?: string | null
          recurring_id?: string | null
          recurring_month?: string | null
          shared_with_partner?: boolean
          status?: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          card_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          installment_group?: string | null
          installment_number?: number | null
          installments_total?: number | null
          kind?: string
          note?: string | null
          occurred_on?: string
          purchase_date?: string | null
          recurring_id?: string | null
          recurring_month?: string | null
          shared_with_partner?: boolean
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_transactions_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "finance_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_transactions_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "finance_recurring"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_subtasks: {
        Row: {
          completed: boolean
          created_at: string
          goal_id: string
          id: string
          order_index: number
          title: string
        }
        Insert: {
          completed?: boolean
          created_at?: string
          goal_id: string
          id?: string
          order_index?: number
          title: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          goal_id?: string
          id?: string
          order_index?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_subtasks_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          category: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          image_url: string | null
          progress_override: number | null
          shared_with_partner: boolean
          status: string
          target_date: string | null
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          image_url?: string | null
          progress_override?: number | null
          shared_with_partner?: boolean
          status?: string
          target_date?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          image_url?: string | null
          progress_override?: number | null
          shared_with_partner?: boolean
          status?: string
          target_date?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          created_at: string
          created_by: string
          date: string
          habit_id: string
          id: string
          status: string
        }
        Insert: {
          created_at?: string
          created_by: string
          date: string
          habit_id: string
          id?: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          date?: string
          habit_id?: string
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          archived: boolean
          color: string
          created_at: string
          created_by: string
          emoji: string | null
          frequency: string
          id: string
          is_shared: boolean
          name: string
          order_index: number
          reminder_time: string | null
          target_per_week: number | null
          updated_at: string
        }
        Insert: {
          archived?: boolean
          color?: string
          created_at?: string
          created_by: string
          emoji?: string | null
          frequency?: string
          id?: string
          is_shared?: boolean
          name: string
          order_index?: number
          reminder_time?: string | null
          target_per_week?: number | null
          updated_at?: string
        }
        Update: {
          archived?: boolean
          color?: string
          created_at?: string
          created_by?: string
          emoji?: string | null
          frequency?: string
          id?: string
          is_shared?: boolean
          name?: string
          order_index?: number
          reminder_time?: string | null
          target_per_week?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      ministry_disciples: {
        Row: {
          age_group: string | null
          birthday: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
          phone: string | null
          started_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          age_group?: string | null
          birthday?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          started_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          age_group?: string | null
          birthday?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          started_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ministry_items: {
        Row: {
          completed: boolean
          created_at: string
          created_by: string
          description: string | null
          disciple_id: string | null
          event_id: string | null
          id: string
          location: string | null
          minutes: number | null
          mood: string | null
          notes: string | null
          scheduled_at: string | null
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          completed?: boolean
          created_at?: string
          created_by: string
          description?: string | null
          disciple_id?: string | null
          event_id?: string | null
          id?: string
          location?: string | null
          minutes?: number | null
          mood?: string | null
          notes?: string | null
          scheduled_at?: string | null
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          disciple_id?: string | null
          event_id?: string | null
          id?: string
          location?: string | null
          minutes?: number | null
          mood?: string | null
          notes?: string | null
          scheduled_at?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ministry_items_disciple_id_fkey"
            columns: ["disciple_id"]
            isOneToOne: false
            referencedRelation: "ministry_disciples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministry_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      ministry_profile: {
        Row: {
          created_at: string
          ministries: string[]
          onboarded_at: string | null
          role: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          ministries?: string[]
          onboarded_at?: string | null
          role?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ministries?: string[]
          onboarded_at?: string | null
          role?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mood_entries: {
        Row: {
          ai_message: string | null
          ai_suggestion: string | null
          ai_title: string | null
          ai_verse: string | null
          created_at: string
          entry_date: string
          id: string
          mood: string
          updated_at: string
          user_id: string
        }
        Insert: {
          ai_message?: string | null
          ai_suggestion?: string | null
          ai_title?: string | null
          ai_verse?: string | null
          created_at?: string
          entry_date?: string
          id?: string
          mood: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_message?: string | null
          ai_suggestion?: string | null
          ai_title?: string | null
          ai_verse?: string | null
          created_at?: string
          entry_date?: string
          id?: string
          mood?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notes: {
        Row: {
          body: string | null
          color: string
          created_at: string
          daily_state: Json
          id: string
          items: Json
          kind: string
          pinned: boolean
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body?: string | null
          color?: string
          created_at?: string
          daily_state?: Json
          id?: string
          items?: Json
          kind: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          color?: string
          created_at?: string
          daily_state?: Json
          id?: string
          items?: Json
          kind?: string
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string
          id: string
          last_push_sent_at: string | null
          monthly_ministry_goal: number
          notif_permission: string | null
          time_zone: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email: string
          id: string
          last_push_sent_at?: string | null
          monthly_ministry_goal?: number
          notif_permission?: string | null
          time_zone?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          last_push_sent_at?: string | null
          monthly_ministry_goal?: number
          notif_permission?: string | null
          time_zone?: string
        }
        Relationships: []
      }
      push_delivery_log: {
        Row: {
          created_at: string
          direction: string
          endpoint: string | null
          error: string | null
          id: string
          payload: Json | null
          payload_title: string | null
          provider_body: string | null
          source: string
          status: number | null
          status_text: string | null
          tag: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          direction: string
          endpoint?: string | null
          error?: string | null
          id?: string
          payload?: Json | null
          payload_title?: string | null
          provider_body?: string | null
          source?: string
          status?: number | null
          status_text?: string | null
          tag?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          direction?: string
          endpoint?: string | null
          error?: string | null
          id?: string
          payload?: Json | null
          payload_title?: string | null
          provider_body?: string | null
          source?: string
          status?: number | null
          status_text?: string | null
          tag?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_diagnostics: {
        Row: {
          created_at: string
          endpoint: string | null
          id: string
          level: string
          message: string | null
          stage: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          endpoint?: string | null
          id?: string
          level?: string
          message?: string | null
          stage: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          endpoint?: string | null
          id?: string
          level?: string
          message?: string | null
          stage?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          application_server_key: string | null
          auth_key: string
          created_at: string
          endpoint: string
          expiration_time: string | null
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        Insert: {
          application_server_key?: string | null
          auth_key: string
          created_at?: string
          endpoint: string
          expiration_time?: string | null
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          application_server_key?: string | null
          auth_key?: string
          created_at?: string
          endpoint?: string
          expiration_time?: string | null
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      routine_exercises: {
        Row: {
          created_at: string
          equipment: string | null
          exercise_id: string | null
          id: string
          muscle_group: string | null
          name: string
          notes: string | null
          order_index: number
          rest_seconds: number | null
          routine_id: string
          target_reps: string | null
          target_sets: number | null
        }
        Insert: {
          created_at?: string
          equipment?: string | null
          exercise_id?: string | null
          id?: string
          muscle_group?: string | null
          name: string
          notes?: string | null
          order_index?: number
          rest_seconds?: number | null
          routine_id: string
          target_reps?: string | null
          target_sets?: number | null
        }
        Update: {
          created_at?: string
          equipment?: string | null
          exercise_id?: string | null
          id?: string
          muscle_group?: string | null
          name?: string
          notes?: string | null
          order_index?: number
          rest_seconds?: number | null
          routine_id?: string
          target_reps?: string | null
          target_sets?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "routine_exercises_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["id"]
          },
        ]
      }
      routines: {
        Row: {
          color: string | null
          created_at: string
          created_by: string
          day_of_week: number | null
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          color?: string | null
          created_at?: string
          created_by: string
          day_of_week?: number | null
          description?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string
          day_of_week?: number | null
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          assigned_to: string | null
          category: string
          completed: boolean
          completed_at: string | null
          completed_by: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          title: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          category?: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          completed?: boolean
          completed_at?: string | null
          completed_by?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_achievements: {
        Row: {
          achievement_key: string
          id: string
          level: number
          progress: number
          unlocked_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          achievement_key: string
          id?: string
          level?: number
          progress?: number
          unlocked_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          achievement_key?: string
          id?: string
          level?: number
          progress?: number
          unlocked_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_achievements_achievement_key_fkey"
            columns: ["achievement_key"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["key"]
          },
        ]
      }
      user_stats: {
        Row: {
          current_streak: number
          last_active_date: string | null
          level: number
          longest_streak: number
          total_xp: number
          updated_at: string
          user_id: string
        }
        Insert: {
          current_streak?: number
          last_active_date?: string | null
          level?: number
          longest_streak?: number
          total_xp?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          current_streak?: number
          last_active_date?: string | null
          level?: number
          longest_streak?: number
          total_xp?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_logs: {
        Row: {
          completed: boolean
          created_at: string
          id: string
          notes: string | null
          performed_at: string
          performed_by: string
          routine_id: string | null
          title: string | null
        }
        Insert: {
          completed?: boolean
          created_at?: string
          id?: string
          notes?: string | null
          performed_at?: string
          performed_by: string
          routine_id?: string | null
          title?: string | null
        }
        Update: {
          completed?: boolean
          created_at?: string
          id?: string
          notes?: string | null
          performed_at?: string
          performed_by?: string
          routine_id?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_logs_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_couple_invitation: {
        Args: { _token: string }
        Returns: {
          connected_at: string
          id: string
          user_a: string
          user_b: string
        }
        SetofOptions: {
          from: "*"
          to: "couples"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_partner_id: { Args: { uid: string }; Returns: string }
      is_allowed_user: { Args: never; Returns: boolean }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
