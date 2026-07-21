DELETE FROM `transactions`
WHERE
  (`merchant` = 'Monthly salary' AND `note` = 'Salary credit' AND `amount_paise` = 12000000)
  OR (`merchant` = 'House rent' AND `note` = 'Monthly rent' AND `amount_paise` = 1250000)
  OR (`merchant` = 'Fresh Basket' AND `note` = 'Groceries' AND `amount_paise` = 420000)
  OR (`merchant` = 'Freelance project' AND `note` = 'Website project' AND `amount_paise` = 1850000)
  OR (`merchant` = 'City transport' AND `note` = 'Travel' AND `amount_paise` = 98000)
  OR (`merchant` = 'Electricity bill' AND `note` = 'Monthly bill' AND `amount_paise` = 186000)
  OR (`merchant` = 'Everyday Store' AND `note` = 'Household items' AND `amount_paise` = 370000)
  OR (`merchant` = 'Learning platform' AND `note` = 'Course fee' AND `amount_paise` = 260000)
  OR (`merchant` = 'Coffee Corner' AND `note` = 'Coffee' AND `amount_paise` = 32000)
  OR (`merchant` = 'Weekend outing' AND `note` = 'Recreation' AND `amount_paise` = 210000);
