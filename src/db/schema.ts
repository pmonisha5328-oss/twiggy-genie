import {
  pgTable, text, integer, boolean, real, timestamp, uuid, jsonb,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull().default(''),
  token: text('token').notNull().unique(),
  diet: text('diet').notNull().default('veg'),
  allergens: jsonb('allergens').notNull().default([]),
  city: text('city').notNull().default(''),
  address: text('address').notNull().default(''),
  budget: integer('budget').notNull().default(500),
  lat: real('lat'),
  lng: real('lng'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const signupOtps = pgTable('signup_otps', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().default(''),
  phone: text('phone').notNull(),
  email: text('email').notNull(),
  city: text('city').notNull().default(''),
  address: text('address').notNull().default(''),
  otp: text('otp').notNull(),
  verified: boolean('verified').notNull().default(false),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const restaurants = pgTable('restaurants', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  city: text('city').notNull().default(''),
  cuisine: text('cuisine').notNull().default(''),
  rating: real('rating').notNull().default(0),
  isOpen: boolean('is_open').notNull().default(true),
  description: text('description').notNull().default(''),
  lat: real('lat'),
  lng: real('lng'),
});

export const dishes = pgTable('dishes', {
  id: text('id').primaryKey(),
  restaurantId: text('restaurant_id').notNull(),
  name: text('name').notNull(),
  vegType: text('veg_type').notNull(),
  jainFriendly: boolean('jain_friendly').notNull().default(false),
  spiceLevel: integer('spice_level').notNull().default(0),
  allergens: text('allergens').notNull().default(''),
  price: integer('price').notNull(),
  prepMinutes: integer('prep_minutes').notNull().default(15),
  rating: real('rating').notNull().default(0),
});

export const cartItems = pgTable('cart_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  dishId: text('dish_id').notNull(),
  restaurantId: text('restaurant_id').notNull(),
  qty: integer('qty').notNull().default(1),
  addedAt: timestamp('added_at').notNull().defaultNow(),
});

export const confirmations = pgTable('confirmations', {
  id: text('id').primaryKey(),
  userId: uuid('user_id').notNull(),
  cartHash: text('cart_hash').notNull(),
  total: integer('total').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  restaurantId: text('restaurant_id').notNull(),
  status: text('status').notNull().default('PLACED'),
  total: integer('total').notNull(),
  confirmationIdUsed: text('confirmation_id_used').notNull(),
  itemsJson: text('items_json').notNull().default('[]'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const groupSessions = pgTable('group_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  code: text('code').notNull().unique(),
  hostUserId: uuid('host_user_id').notNull(),
  restaurantId: text('restaurant_id').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const groupItems = pgTable('group_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  groupId: uuid('group_id').notNull(),
  friendName: text('friend_name').notNull(),
  dishId: text('dish_id').notNull(),
  dishName: text('dish_name').notNull(),
  price: integer('price').notNull(),
  qty: integer('qty').notNull().default(1),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});