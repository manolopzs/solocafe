class CreatePlaces < ActiveRecord::Migration[8.1]
  def change
    create_table :places, id: :uuid do |t|
      t.string :osm_id, null: false
      t.string :name, null: false
      t.decimal :lat, precision: 10, scale: 8, null: false
      t.decimal :lng, precision: 11, scale: 8, null: false
      t.text :address
      t.text :opening_hours
      t.timestamps

      t.index :osm_id, unique: true
      t.index [ :lat, :lng ]
    end
  end
end
