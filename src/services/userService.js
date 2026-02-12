const supabase = require("../configs/supabase");
const bcrypt = require("bcrypt");
const crypto = require("crypto");

class UserService {
  async createUser(username, password, email) {
    const saltRounds = 10;
    const hash = await bcrypt.hash(password, saltRounds);

    const { data, error } = await supabase
      .from("Users")
      .insert([{ username, password: hash, email, points: 0 }])
      .select()
      .single();

    if (error) {
      if (error.code === "23505") { // Postgres unique constraint violation
        throw new Error("Username already exists.");
      }
      throw error;
    }
    return data;
  }

  async getUserByUsername(username) {
    const { data, error } = await supabase
      .from("Users")
      .select("*")
      .eq("username", username)
      .single();

    if (error && error.code !== "PGRST116") throw error; // PGRST116 is "Row not found"
    return data;
  }

  async getUserById(userId) {
    const { data, error } = await supabase
      .from("Users")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (error && error.code !== "PGRST116") throw error;
    return data;
  }

  async getAllUsers() {
    const { data, error } = await supabase
      .from("Users")
      .select("user_id, username, email, points");
    
    if (error) throw error;
    return data;
  }

  async updateUser(userId, updates) {
    const { data, error } = await supabase
      .from("Users")
      .update(updates)
      .eq("user_id", userId)
      .select();

    if (error) {
       if (error.code === "23505") { 
        throw new Error("Username already exists.");
      }
      throw error;
    }
    return data ? data[0] : null;
  }

  async getLeaderboard() {
    const { data, error } = await supabase
      .from("Users")
      .select("username, points, rank:points") // Rank isn't native, doing logic in JS
      .order("points", { ascending: false });

    if (error) throw error;
    return data;
  }

  async getUserByEmail(email) {
    const { data, error } = await supabase
      .from("Users")
      .select("*")
      .eq("email", email)
      .single();
    
    // Supabase returns null data and error on not found usually? Or PGRST116.
    if (error && error.code !== "PGRST116") throw error;
    return data;
  }

  async saveResetToken(email, token, expiry) {
    const { error } = await supabase
      .from("Users")
      .update({ reset_token: token, reset_token_expiry: expiry })
      .eq("email", email);

    if (error) throw error;
  }

  async getUserByResetToken(token) {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from("Users")
      .select("*")
      .eq("reset_token", token)
      .gt("reset_token_expiry", now)
      .single();
    
    if (error && error.code !== "PGRST116") throw error;
    return data;
  }

  async updatePassword(userId, password) {
    const { error } = await supabase
      .from("Users")
      .update({ 
        password: password, 
        reset_token: null, 
        reset_token_expiry: null 
      })
      .eq("user_id", userId);
    
    if (error) throw error;
  }
}

module.exports = new UserService();
