-- Datos de demostración (solo desarrollo local). Contraseña de todos: demo1234
do $$
declare
  v_rest uuid := '11111111-1111-1111-1111-111111111111';
  v_super uuid := 'aaaaaaaa-0000-0000-0000-000000000001';
  v_owner uuid := 'aaaaaaaa-0000-0000-0000-000000000002';
  v_kitchen uuid := 'aaaaaaaa-0000-0000-0000-000000000003';
  v_waiter uuid := 'aaaaaaaa-0000-0000-0000-000000000004';
  u record;
  c_pup uuid; c_beb uuid; c_pos uuid;
begin
  for u in select * from (values
      (v_super, 'super@mesaqr.app'), (v_owner, 'dueno@demo.com'),
      (v_kitchen, 'cocina@demo.com'), (v_waiter, 'mesero@demo.com')) as x(id, email)
  loop
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt('demo1234', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now());
  end loop;

  insert into public.super_admins values (v_super);

  insert into public.restaurants (id, name, slug, phone, address)
    values (v_rest, 'Pupusería La Esquina', 'la-esquina', '2222-0000', 'San Salvador');

  insert into public.staff (user_id, restaurant_id, role, name, email) values
    (v_owner, v_rest, 'owner', 'Dueño Demo', 'dueno@demo.com'),
    (v_kitchen, v_rest, 'kitchen', 'Cocina', 'cocina@demo.com'),
    (v_waiter, v_rest, 'waiter', 'Mesero Carlos', 'mesero@demo.com');

  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Pupusas', 1) returning id into c_pup;
  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Bebidas', 2) returning id into c_beb;
  insert into public.categories (restaurant_id, name, position) values (v_rest, 'Postres', 3) returning id into c_pos;

  insert into public.menu_items (restaurant_id, category_id, name, description, price, position) values
    (v_rest, c_pup, 'Pupusa revuelta', 'Chicharrón, frijol y queso', 0.75, 1),
    (v_rest, c_pup, 'Pupusa de queso con loroco', 'Queso fresco con flor de loroco', 0.80, 2),
    (v_rest, c_pup, 'Pupusa de frijol con queso', 'Frijol molido y queso', 0.70, 3),
    (v_rest, c_pup, 'Pupusa de chicharrón', 'Chicharrón molido', 0.75, 4),
    (v_rest, c_beb, 'Horchata', 'Vaso de 16 oz', 1.00, 1),
    (v_rest, c_beb, 'Café de olla', 'Taza', 0.90, 2),
    (v_rest, c_beb, 'Gaseosa', 'Lata 355 ml', 1.00, 3),
    (v_rest, c_pos, 'Quesadilla salvadoreña', 'Porción', 1.25, 1),
    (v_rest, c_pos, 'Plátanos en mole', 'Porción', 1.50, 2);

  insert into public.tables (restaurant_id, name, token) values
    (v_rest, 'Mesa 1', 'demo-mesa-1'), (v_rest, 'Mesa 2', 'demo-mesa-2'),
    (v_rest, 'Mesa 3', 'demo-mesa-3'), (v_rest, 'Mesa 4', 'demo-mesa-4');
end $$;
