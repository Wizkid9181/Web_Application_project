-- =====================================================================================
-- KrishiSheba demo data. Run this in Supabase > SQL Editor AFTER you have registered these
-- accounts on the website (Register page). Use any password you like; never write it here.
--
--   Mobile        Name             Register as   Becomes
--   01700000001   Farhana Rahman   Farmer        Admin (this script promotes the account)
--   01711000002   Nasrin Akter     Officer       Approved officer, district Bogura
--   01711000001   Rahim Uddin      Farmer        Owner of "Sherpur Farmers Group", Bogura
--   01711000004   Salma Begum      Farmer        Group member (can send and edit group reports)
--   01711000005   Abdul Karim      Farmer        Group member (can send group reports)
--
-- Register everyone with district Bogura. Accounts you did not register are skipped.
-- Running it again adds the sample reports and posts again.
-- =====================================================================================
do $$
declare
  admin_id  uuid := (select id from public.profiles where mobile = '01700000001');
  nasrin    uuid := (select id from public.profiles where mobile = '01711000002');
  rahim     uuid := (select id from public.profiles where mobile = '01711000001');
  salma     uuid := (select id from public.profiles where mobile = '01711000004');
  abdul     uuid := (select id from public.profiles where mobile = '01711000005');
  gid bigint; r bigint; p1 bigint; a1 bigint; a2 bigint;
begin
  if admin_id is not null then
    update public.profiles set role = 'admin', approved = true where id = admin_id;
  end if;
  if nasrin is not null then
    update public.profiles set role = 'officer', approved = true, district = 'Bogura',
           employee_id = coalesce(employee_id, '40112'), office = coalesce(office, 'Sherpur upazila office')
     where id = nasrin;
  end if;
  if rahim is null then
    raise notice 'Rahim (01711000001) is not registered yet, so no sample data was added.';
    return;
  end if;

  -- Farmer group
  insert into public.farmer_groups (name, district, owner_id) values ('Sherpur Farmers Group', 'Bogura', rahim)
    returning id into gid;
  insert into public.group_members (group_id, user_id, can_create, can_update) values (gid, rahim, true, true);
  if salma is not null then
    insert into public.group_members (group_id, user_id, can_create, can_update) values (gid, salma, true, true);
  end if;
  if abdul is not null then
    insert into public.group_members (group_id, user_id, can_create, can_update) values (gid, abdul, true, false);
  end if;

  -- Reports at different stages
  insert into public.reports (farmer_id, crop, problem_type, description, affected_area, upazila, created_at)
  values (rahim, 'Potato', 'Disease', 'Dark, wet-looking patches are spreading on the leaves since the foggy mornings started.',
          '10 decimal', 'Sherpur', now() - interval '1 day');
  insert into public.reports (farmer_id, group_id, crop, problem_type, description, affected_area, upazila, status,
                              officer_id, question, created_at)
  values (rahim, gid, 'Rice (Aman)', 'Pest', 'Plants are turning yellow and drying in round patches near the canal.',
          '1 bigha', 'Sherpur', 'More information needed', nasrin,
          'Do you see small brown insects at the base of the plants?', now() - interval '3 days');
  insert into public.reports (farmer_id, crop, problem_type, description, affected_area, upazila, status, officer_id,
                              diagnosis, actions, prevention, answered_at, created_at)
  values (rahim, 'Tomato', 'Disease', 'Brown spots with rings on the lower leaves of most plants.', '5 decimal', 'Sherpur',
          'Answered', nasrin, 'Early blight',
          'Remove the spotted lower leaves. Water at the base of the plants, not over the leaves. If it spreads, ask me about a fungicide.',
          'Rotate crops next season and stake the plants so the leaves stay dry.', now() - interval '2 days', now() - interval '6 days');
  if salma is not null then
    insert into public.reports (farmer_id, group_id, crop, problem_type, description, affected_area, upazila, created_at)
    values (salma, gid, 'Wheat', 'Nutrient', 'Lower leaves are turning pale yellow from the tips.', '2 bigha', 'Gabtali',
            now() - interval '4 hours');
  end if;
  update public.reports set district = 'Bogura' where farmer_id in (rahim, salma);

  -- Alerts
  if nasrin is not null then
    insert into public.alerts (officer_id, alert_type, title, advice, district, valid_until) values
      (nasrin, 'Disease outbreak', 'Late blight risk for potato',
       'Foggy mornings this week favour late blight. Check potato leaves every day and contact the upazila office at the first dark patch.',
       'Bogura', current_date + 6),
      (nasrin, 'Pest outbreak', 'Brown planthopper seen in Sherpur',
       'Look at the base of rice plants every two days. Drain the field for 3 to 4 days if you see the insects, and stop extra urea.',
       'Bogura', current_date + 10);
  end if;
  insert into public.alerts (officer_id, alert_type, title, advice, district, valid_until) values
    (admin_id, 'Weather', 'Heavy rain expected', 'Clear drains around seedbeds and delay fertiliser until the rain stops.',
     'Rangpur', current_date + 2);

  -- Disease scans: four late blight scans in Bogura make an automatic outbreak warning
  insert into public.detections (farmer_id, district, crop, disease, confidence, created_at) values
    (rahim, 'Bogura', 'Potato', 'Late blight', 88, now() - interval '2 days'),
    (rahim, 'Bogura', 'Potato', 'Late blight', 81, now() - interval '1 day'),
    (coalesce(salma, rahim), 'Bogura', 'Potato', 'Late blight', 76, now() - interval '20 hours'),
    (coalesce(abdul, rahim), 'Bogura', 'Potato', 'Late blight', 84, now() - interval '5 hours'),
    (rahim, 'Bogura', 'Tomato', 'Early blight', 72, now() - interval '3 days');

  -- Forum
  insert into public.forum_posts (user_id, crop, title, body, created_at)
  values (coalesce(salma, rahim), 'Rice', 'Round yellow patches in my rice field',
          'Round yellow patches appeared last week and the plants in them are drying. What could it be?', now() - interval '6 days')
  returning id into p1;
  insert into public.forum_answers (post_id, user_id, body, created_at)
  values (p1, coalesce(abdul, rahim), 'Check the base of the plants for small brown insects. Last year it was planthopper in my field, and draining the water for a few days helped.', now() - interval '6 days')
  returning id into a1;
  if nasrin is not null then
    insert into public.forum_answers (post_id, user_id, body, verified, created_at)
    values (p1, nasrin, 'This matches brown planthopper, which is active in Bogura now. Drain the field for 3 to 4 days and stop extra urea. Contact your upazila office before spraying.', true, now() - interval '5 days')
    returning id into a2;
    insert into public.answer_votes (answer_id, user_id) values (a2, rahim);
  end if;
  insert into public.forum_posts (user_id, crop, title, body, created_at)
  values (rahim, 'Potato', 'Is it too late to plant potato this week?',
          'My land is ready now. Will I still get a good yield if I plant this week?', now() - interval '2 days');

  raise notice 'Demo data added.';
end $$;
