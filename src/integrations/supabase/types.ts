export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      app_private: {
        Row: {
          key: string;
          value: string;
        };
        ComputedFields: never;
        Insert: {
          key: string;
          value: string;
        };
        Update: {
          key?: string;
          value?: string;
        };
        Relationships: [];
      };
      customers: {
        Row: {
          address: string;
          created_at: string;
          id: string;
          name: string;
          phone: string;
          shop_id: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          created_at?: string;
          id?: string;
          name: string;
          phone: string;
          shop_id: string;
        };
        Update: {
          address?: string;
          created_at?: string;
          id?: string;
          name?: string;
          phone?: string;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "customers_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          created_at: string;
          day: string;
          id: string;
          method: string;
          note: string;
          received_by_name: string;
          sale_id: string;
          shop_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          day: string;
          id?: string;
          method?: string;
          note?: string;
          received_by_name?: string;
          sale_id: string;
          shop_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          day?: string;
          id?: string;
          method?: string;
          note?: string;
          received_by_name?: string;
          sale_id?: string;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      product_costs: {
        Row: {
          cost: number;
          product_id: string;
          shop_id: string;
        };
        ComputedFields: never;
        Insert: {
          cost?: number;
          product_id: string;
          shop_id: string;
        };
        Update: {
          cost?: number;
          product_id?: string;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_costs_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_costs_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          category: string;
          created_at: string;
          id: string;
          name: string;
          price: number;
          shop_id: string;
          sku: string;
          stock: number;
        };
        ComputedFields: never;
        Insert: {
          category?: string;
          created_at?: string;
          id?: string;
          name: string;
          price: number;
          shop_id: string;
          sku: string;
          stock?: number;
        };
        Update: {
          category?: string;
          created_at?: string;
          id?: string;
          name?: string;
          price?: number;
          shop_id?: string;
          sku?: string;
          stock?: number;
        };
        Relationships: [
          {
            foreignKeyName: "products_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      sale_installments: {
        Row: {
          amount: number;
          due_date: string;
          id: string;
          paid: number;
          sale_id: string;
          sequence: number;
          shop_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          due_date: string;
          id?: string;
          paid?: number;
          sale_id: string;
          sequence: number;
          shop_id: string;
        };
        Update: {
          amount?: number;
          due_date?: string;
          id?: string;
          paid?: number;
          sale_id?: string;
          sequence?: number;
          shop_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sale_installments_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sale_installments_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      sale_items: {
        Row: {
          id: string;
          list_price: number;
          position: number;
          product_id: string;
          product_name: string;
          quantity: number;
          sale_id: string;
          shop_id: string;
          unit_price: number;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          list_price: number;
          position?: number;
          product_id: string;
          product_name: string;
          quantity: number;
          sale_id: string;
          shop_id: string;
          unit_price: number;
        };
        Update: {
          id?: string;
          list_price?: number;
          position?: number;
          product_id?: string;
          product_name?: string;
          quantity?: number;
          sale_id?: string;
          shop_id?: string;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sale_items_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      sales: {
        Row: {
          cancelled_at: string | null;
          created_at: string;
          customer_id: string;
          due_date: string;
          id: string;
          initial_paid: number;
          months: number;
          paid: number;
          product_name: string;
          quantity: number;
          refunded: number;
          sale_type: string;
          shop_id: string;
          sold_by: string | null;
          sold_by_name: string;
          total: number;
        };
        ComputedFields: never;
        Insert: {
          cancelled_at?: string | null;
          created_at?: string;
          customer_id: string;
          due_date: string;
          id: string;
          initial_paid?: number;
          months?: number;
          paid?: number;
          product_name?: string;
          quantity?: number;
          refunded?: number;
          sale_type: string;
          shop_id: string;
          sold_by?: string | null;
          sold_by_name?: string;
          total?: number;
        };
        Update: {
          cancelled_at?: string | null;
          created_at?: string;
          customer_id?: string;
          due_date?: string;
          id?: string;
          initial_paid?: number;
          months?: number;
          paid?: number;
          product_name?: string;
          quantity?: number;
          refunded?: number;
          sale_type?: string;
          shop_id?: string;
          sold_by?: string | null;
          sold_by_name?: string;
          total?: number;
        };
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sales_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shop_members: {
        Row: {
          created_at: string;
          email: string;
          id: string;
          name: string;
          role: string;
          shop_id: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          id?: string;
          name?: string;
          role?: string;
          shop_id: string;
          user_id?: string | null;
        };
        Update: {
          created_at?: string;
          email?: string;
          id?: string;
          name?: string;
          role?: string;
          shop_id?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "shop_members_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      shops: {
        Row: {
          address: string;
          auto_dark: boolean;
          created_at: string;
          dark: boolean;
          id: string;
          name: string;
          phone: string;
          sms_connected: boolean;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          auto_dark?: boolean;
          created_at?: string;
          dark?: boolean;
          id?: string;
          name?: string;
          phone?: string;
          sms_connected?: boolean;
        };
        Update: {
          address?: string;
          auto_dark?: boolean;
          created_at?: string;
          dark?: boolean;
          id?: string;
          name?: string;
          phone?: string;
          sms_connected?: boolean;
        };
        Relationships: [];
      };
      sms_logs: {
        Row: {
          at: string;
          error: string | null;
          id: string;
          installment_id: string | null;
          key: string;
          message: string;
          phone: string;
          sale_id: string | null;
          shop_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          at?: string;
          error?: string | null;
          id?: string;
          installment_id?: string | null;
          key: string;
          message: string;
          phone: string;
          sale_id?: string | null;
          shop_id: string;
          status?: string;
        };
        Update: {
          at?: string;
          error?: string | null;
          id?: string;
          installment_id?: string | null;
          key?: string;
          message?: string;
          phone?: string;
          sale_id?: string | null;
          shop_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sms_logs_sale_id_fkey";
            columns: ["sale_id"];
            isOneToOne: false;
            referencedRelation: "sales";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sms_logs_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: false;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
      sms_settings: {
        Row: {
          automation: NonNullable<Json>;
          eskiz_email: string;
          eskiz_password_enc: string;
          sender: string;
          shop_id: string;
          token_at: string | null;
          token_enc: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          automation?: NonNullable<Json>;
          eskiz_email?: string;
          eskiz_password_enc?: string;
          sender?: string;
          shop_id: string;
          token_at?: string | null;
          token_enc?: string | null;
          updated_at?: string;
        };
        Update: {
          automation?: NonNullable<Json>;
          eskiz_email?: string;
          eskiz_password_enc?: string;
          sender?: string;
          shop_id?: string;
          token_at?: string | null;
          token_enc?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sms_settings_shop_id_fkey";
            columns: ["shop_id"];
            isOneToOne: true;
            referencedRelation: "shops";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      cancel_sale: { Args: { p_sale: string }; Returns: number };
      create_sale: {
        Args: {
          p_address: string;
          p_down: number;
          p_due: string;
          p_id: string;
          p_items: Json;
          p_months: number;
          p_name: string;
          p_phone: string;
          p_type: string;
        };
        Returns: string;
      };
      current_shop_id: { Args: Record<PropertyKey, never>; Returns: string };
      ensure_shop: { Args: Record<PropertyKey, never>; Returns: Json };
      is_shop_owner: { Args: Record<PropertyKey, never>; Returns: boolean };
      receive_payment: {
        Args: {
          p_amount: number;
          p_method: string;
          p_note: string;
          p_sale: string;
        };
        Returns: number;
      };
      receive_stock: {
        Args: { p_product: string; p_quantity: number };
        Returns: number;
      };
      shop_report: { Args: { p_from: string; p_to: string }; Returns: Json };
      shop_report_rows: {
        Args: { p_from: string; p_offset: number; p_to: string };
        Returns: Json;
      };
      shop_sales: {
        Args: {
          p_offset: number;
          p_overdue: boolean;
          p_q: string;
          p_sort: string;
        };
        Returns: Json;
      };
      shop_summary: { Args: Record<PropertyKey, never>; Returns: Json };
      shop_customers: {
        Args: { p_offset: number; p_overdue: boolean; p_q: string; p_sort: string };
        Returns: Json;
      };
      sms_open_count: { Args: { p_shop: string }; Returns: number };
      sms_open_installments: {
        Args: { p_sale?: string; p_shop: string };
        Returns: {
          amount: number;
          customer: string;
          due: string;
          id: string;
          phone: string;
          product: string;
          sale_id: string;
          shop: string;
        }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
